const API_VERSION = "v25.0";
const json = (body, status=200) => new Response(JSON.stringify(body), {status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
class HttpError extends Error { constructor(message,status=400){super(message);this.status=status;} }
function requiredEnv(env){
  for(const key of ["SUPABASE_URL","SUPABASE_ANON_KEY"]){
    if(!env[key]) throw new HttpError("Worker configuration is missing "+key+".",503);
  }
}
function bearer(request){
  const value=request.headers.get("Authorization")||"";
  if(!value.startsWith("Bearer ")) throw new HttpError("Please sign in to continue.",401);
  return value.slice(7);
}
async function supabaseRequest(env,token,path,options={}){
  const response=await fetch(env.SUPABASE_URL.replace(/\/$/,"")+"/rest/v1/"+path,{
    method:options.method||"GET",
    headers:{"apikey":env.SUPABASE_ANON_KEY,"Authorization":"Bearer "+token,"Content-Type":"application/json","Accept":"application/json",...(options.prefer?{"Prefer":options.prefer}:{})},
    body:options.body?JSON.stringify(options.body):undefined
  });
  const text=await response.text();
  let data=null;try{data=text?JSON.parse(text):null}catch{data=text}
  if(!response.ok) throw new HttpError(data?.message||data?.hint||"Supabase request failed.",response.status);
  return data;
}

async function serviceRequest(env,path,options={}){
  const key=env.SUPABASE_SERVICE_ROLE_KEY;
  if(!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured in Cloudflare Worker secrets.");
  const response=await fetch(env.SUPABASE_URL.replace(/\/$/,"")+"/rest/v1/"+path,{
    method:options.method||"GET",
    headers:{"apikey":key,"Authorization":"Bearer "+key,"Content-Type":"application/json","Accept":"application/json",...(options.prefer?{"Prefer":options.prefer}:{})},
    body:options.body?JSON.stringify(options.body):undefined
  });
  const text=await response.text();
  let data=null;try{data=text?JSON.parse(text):null}catch{data=text}
  if(!response.ok) throw new Error(data?.message||data?.hint||"Supabase automation queue request failed.");
  return data;
}

async function requireAdmin(request,env){
  requiredEnv(env);
  const token=bearer(request);
  const userResponse=await fetch(env.SUPABASE_URL.replace(/\/$/,"")+"/auth/v1/user",{headers:{"apikey":env.SUPABASE_ANON_KEY,"Authorization":"Bearer "+token}});
  if(!userResponse.ok) throw new HttpError("Your login session is invalid or expired.",401);
  const user=await userResponse.json();
  const profiles=await supabaseRequest(env,token,"profiles?select=id,role&id=eq."+encodeURIComponent(user.id)+"&limit=1");
  if(!profiles?.length||profiles[0].role!=="admin") throw new HttpError("Administrator access is required.",403);
  return {token,user};
}
async function graphPost(url,params){
  let response;
  try{
    response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:params.toString()});
  }catch(error){
    const uncertain=new Error("Meta did not return a response. The post may have been accepted; verify it in Meta before retrying.");
    uncertain.uncertain=true;
    throw uncertain;
  }
  const data=await response.json().catch(()=>({}));
  if(!response.ok||data.error){
    const failure=new Error(data.error?.message||"Meta Graph API request failed.");
    if(response.status>=500||response.status===429) failure.uncertain=true;
    throw failure;
  }
  if(!data.id){
    const uncertain=new Error("Meta returned no confirmation ID. The request may have succeeded; verify Meta before retrying.");
    uncertain.uncertain=true;
    throw uncertain;
  }
  return data;
}
const MRSA_BRAND_SIGNATURE = "MrSa Properties\nYour Local Property Guide\nBuild assets • Grow wealth • Create your future";
function withMrSaBrandSignature(value, maxLength = 5000) {
  const body = String(value || "").trim();
  if (body.includes(MRSA_BRAND_SIGNATURE)) return body.slice(0, maxLength);
  const suffix = "\n\n" + MRSA_BRAND_SIGNATURE;
  const available = Math.max(0, maxLength - suffix.length);
  const trimmed = body.length > available
    ? body.slice(0, Math.max(0, available - 1)).trimEnd() + "…"
    : body;
  return (trimmed + suffix).slice(0, maxLength);
}

async function publishInstagram(env,post,onContainerCreated){
  if(!env.INSTAGRAM_ACCESS_TOKEN||!env.INSTAGRAM_ACCOUNT_ID) throw new Error("Instagram publishing is not configured. Add INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_ACCOUNT_ID as Cloudflare secrets/variables.");
  const imageUrl=new URL(post.image_url);
  if(imageUrl.protocol!=="https:") throw new Error("Instagram requires a publicly accessible HTTPS image URL.");
  const supabaseHost=new URL(env.SUPABASE_URL).hostname;
  const publicSiteHost=new URL(SITE_ORIGIN).hostname;
  if(imageUrl.hostname!==supabaseHost&&imageUrl.hostname!==publicSiteHost) throw new Error("Instagram image must be hosted on MrSa's public site or Supabase storage.");
  const imageCheck=await fetch(imageUrl.toString(),{method:"HEAD"});
  if(!imageCheck.ok) throw new Error("Instagram could not access the property image. Check that the image URL is public.");
  const contentType=(imageCheck.headers.get("content-type")||"").toLowerCase();
  let instagramImageUrl=imageUrl.toString();
  if(contentType!=="image/jpeg"){
    if(!contentType.startsWith("image/")) throw new Error("Instagram could not identify this property photo as a supported image: "+(contentType||"unknown content type")+".");
    const workerOrigin=(env.MRSA_PUBLIC_ORIGIN||"https://mrsa.mrsaproperties.workers.dev").replace(/\/$/,"");
    instagramImageUrl=workerOrigin+"/cdn-cgi/image/format=jpeg,quality=90,background=white/"+imageUrl.toString();
    // Use GET (not HEAD) to verify Cloudflare actually returns JPEG bytes.
    // A HEAD response alone can report metadata without proving the transformed body.
    const convertedCheck=await fetch(instagramImageUrl);
    const convertedType=(convertedCheck.headers.get("content-type")||"").toLowerCase();
    const reader=convertedCheck.body?.getReader();
    let jpegSignature=new Uint8Array(0);
    while(reader&&jpegSignature.length<3){
      const chunk=await reader.read();
      if(chunk.done) break;
      const combined=new Uint8Array(jpegSignature.length+(chunk.value?.length||0));
      combined.set(jpegSignature);
      if(chunk.value?.length) combined.set(chunk.value,jpegSignature.length);
      jpegSignature=combined;
    }
    await reader?.cancel().catch(()=>{});
    const isJpegBytes=jpegSignature.length>=3&&jpegSignature[0]===0xff&&jpegSignature[1]===0xd8&&jpegSignature[2]===0xff;
    if(!convertedCheck.ok||!convertedType.startsWith("image/jpeg")||!isJpegBytes){
      throw new Error("MrSa could not verify a real JPEG conversion for this property photo. Check Cloudflare Worker image URL transformations and the Supabase image allowlist, then retry.");
    }
  }
  const base="https://graph.facebook.com/"+(env.INSTAGRAM_GRAPH_API_VERSION||API_VERSION);
  const createParams=new URLSearchParams({image_url:instagramImageUrl,caption:withMrSaBrandSignature(post.caption,2200),access_token:env.INSTAGRAM_ACCESS_TOKEN});
  const container=await graphPost(base+"/"+env.INSTAGRAM_ACCOUNT_ID+"/media",createParams);
  if(!container.id) throw new Error("Meta did not return a media container ID.");
  if(onContainerCreated){
    try{await onContainerCreated(container.id);}
    catch(saveError){
      const review=new Error("Instagram created a media container, but MrSa could not save its ID. Verify the queue record before retrying. "+String(saveError?.message||""));
      review.reviewRequired=true;
      throw review;
    }
  }
  let ready=false;
  for(let attempt=0;attempt<5;attempt++){
    const statusUrl=new URL(base+"/"+container.id);
    statusUrl.searchParams.set("fields","status_code");
    statusUrl.searchParams.set("access_token",env.INSTAGRAM_ACCESS_TOKEN);
    const statusResponse=await fetch(statusUrl.toString());
    const statusData=await statusResponse.json().catch(()=>({}));
    if(!statusResponse.ok||statusData.error) throw new Error(statusData.error?.message||"Could not check Instagram media status.");
    if(statusData.status_code==="FINISHED"||!statusData.status_code){ready=true;break;}
    if(statusData.status_code==="ERROR"||statusData.status_code==="EXPIRED") throw new Error("Instagram media processing status: "+statusData.status_code+".");
    await new Promise(resolve=>setTimeout(resolve,1200));
  }
  if(!ready) throw new Error("Instagram is still processing the image. Please try publishing again shortly.");
  const publishParams=new URLSearchParams({creation_id:container.id,access_token:env.INSTAGRAM_ACCESS_TOKEN});
  const published=await graphPost(base+"/"+env.INSTAGRAM_ACCOUNT_ID+"/media_publish",publishParams);
  if(!published.id) throw new Error("Meta did not return the published media ID.");
  let permalink=null;
  try{
    const mediaUrl=new URL(base+"/"+published.id);
    mediaUrl.searchParams.set("fields","permalink");
    mediaUrl.searchParams.set("access_token",env.INSTAGRAM_ACCESS_TOKEN);
    const mediaResponse=await fetch(mediaUrl.toString());
    const mediaData=await mediaResponse.json();
    if(mediaResponse.ok) permalink=mediaData.permalink||null;
  }catch{}
  return {containerId:container.id,mediaId:published.id,permalink};
}

async function publishFacebook(env,post){
  const missing=[];
  if(!String(env.FACEBOOK_PAGE_ACCESS_TOKEN||"").trim()) missing.push("FACEBOOK_PAGE_ACCESS_TOKEN");
  if(!String(env.FACEBOOK_PAGE_ID||"").trim()) missing.push("FACEBOOK_PAGE_ID");
  if(missing.length) throw new Error("The deployed Worker cannot read: "+missing.join(", ")+". Re-save the missing value under mrsa → Production → Settings → Variables and Secrets, then redeploy.");
  const base="https://graph.facebook.com/"+(env.FACEBOOK_GRAPH_API_VERSION||API_VERSION);
  const params=new URLSearchParams({message:withMrSaBrandSignature(post.caption,5000),link:post.article_url,access_token:env.FACEBOOK_PAGE_ACCESS_TOKEN});
  // Text-first blog articles are shared as native link posts, never as fake photo posts.
  const published=await graphPost(base+"/"+env.FACEBOOK_PAGE_ID+"/feed",params);
  const postId=published.id||null;
  if(!postId) throw new Error("Meta did not return a Facebook post ID.");
  let permalink=null;
  try{
    const postUrl=new URL(base+"/"+postId);
    postUrl.searchParams.set("fields","permalink_url");
    postUrl.searchParams.set("access_token",env.FACEBOOK_PAGE_ACCESS_TOKEN);
    const response=await fetch(postUrl.toString());
    const data=await response.json();
    if(response.ok) permalink=data.permalink_url||null;
  }catch{}
  return {mediaId:null,postId,permalink};
}


function getIndiaClock(date=new Date()){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return {hour:Number(values.hour),minute:Number(values.minute)};
}

async function getEligibleAutoPropertyIds(env,listingIds){
  const ids=[...new Set((listingIds||[]).filter(Boolean))];
  if(!ids.length) return new Set();
  const inFilter="("+ids.map(id=>encodeURIComponent(id)).join(",")+")";
  const listings=await serviceRequest(env,"listings?select=id,status&id=in."+inFilter+"&status=eq.approved");
  if(!listings?.length) return new Set();
  const approvedIds=listings.map(row=>row.id);
  const photos=await serviceRequest(env,"listing_images?select=listing_id,url&listing_id=in.("+approvedIds.map(id=>encodeURIComponent(id)).join(",")+")");
  const photoIds=new Set((photos||[]).filter(row=>/^https:\/\//i.test(String(row.url||""))).map(row=>row.listing_id));
  return new Set(approvedIds.filter(id=>photoIds.has(id)));
}

async function ensureBlogSocialImage(env,post){
  if(post.image_url&&/^https:\/\//i.test(post.image_url)){
    try{
      const existingUrl=new URL(post.image_url);
      const supabaseHost=new URL(env.SUPABASE_URL).hostname;
      const publicSiteHost=new URL(SITE_ORIGIN).hostname;
      if(existingUrl.protocol==="https:"&&(existingUrl.hostname===supabaseHost||existingUrl.hostname===publicSiteHost)){
        const existingCheck=await fetch(existingUrl.toString(),{method:"HEAD"});
        if(existingCheck.ok&&(existingCheck.headers.get("content-type")||"").toLowerCase().startsWith("image/"))return existingUrl.toString();
      }
    }catch{}
  }
  if(!env.AI||typeof env.AI.run!=="function")throw new Error("Cloudflare Workers AI is not available to generate the Instagram guide image. Check the AI binding and redeploy.");
  const articleRows=await serviceRequest(env,"blog_articles?select=title,slug,category,excerpt&id=eq."+encodeURIComponent(post.article_id)+"&limit=1");
  const article=articleRows?.[0];
  if(!article)throw new Error("The published Property Guide could not be found for image generation.");
  const title=String(article.title||"MrSa Property Guide").replace(/\s+/g," ").trim().slice(0,180);
  const category=String(article.category||"Property Knowledge").replace(/\s+/g," ").trim().slice(0,80);
  const prompt="Create a premium square 1:1 real-estate editorial social media graphic for MrSa Properties, a trusted local property guidance brand in Vellore, Tamil Nadu, India. Topic: "+title+". Category: "+category+". Use a sophisticated forest-green, warm-gold and ivory brand palette, polished realistic architectural/property photography, clean editorial composition, subtle gold framing and generous readable negative space. Include the exact brand wording 'MrSa Properties' and 'Your Local Property Guide' as a tasteful footer if legible. The image should visually explain the guide topic, look authentic to Tamil Nadu real estate, and must not contain fake logos, watermarks, phone numbers, invented property prices, or garbled small text.";
  const generated=await env.AI.run("@cf/black-forest-labs/flux-1-schnell",{prompt,steps:4});
  if(!generated||typeof generated.image!=="string"||!generated.image)throw new Error("Cloudflare AI did not return a generated image for this Property Guide.");
  const binary=atob(generated.image);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  if(bytes.length<1000||bytes[0]!==0xff||bytes[1]!==0xd8||bytes[2]!==0xff)throw new Error("Cloudflare AI returned an image that is not a valid JPEG.");
  const serviceKey=String(env.SUPABASE_SERVICE_ROLE_KEY||"").trim();
  if(!serviceKey)throw new Error("SUPABASE_SERVICE_ROLE_KEY is required to store the generated Instagram image.");
  const storagePath="blog-social/"+encodeURIComponent(post.article_id)+".jpg";
  const storageBase=env.SUPABASE_URL.replace(/\/$/,"");
  const upload=await fetch(storageBase+"/storage/v1/object/property-images/"+storagePath,{
    method:"POST",
    headers:{"apikey":serviceKey,"Authorization":"Bearer "+serviceKey,"Content-Type":"image/jpeg","Cache-Control":"public, max-age=31536000","x-upsert":"true"},
    body:bytes
  });
  if(!upload.ok){
    const detail=await upload.text().catch(()=>"");
    throw new Error("Could not save the generated guide image to Supabase Storage. Check that the public property-images bucket exists and permits service-role uploads. "+detail.slice(0,240));
  }
  const imageUrl=storageBase+"/storage/v1/object/public/property-images/"+storagePath;
  const verify=await fetch(imageUrl,{method:"HEAD"});
  const contentType=(verify.headers.get("content-type")||"").toLowerCase();
  if(!verify.ok||!contentType.startsWith("image/jpeg"))throw new Error("The generated guide image was stored but its public HTTPS URL could not be verified.");
  const saved=await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(post.id)+"&status=eq.publishing",{method:"PATCH",prefer:"return=representation",body:{image_url:imageUrl}});
  if(!saved?.length)throw new Error("The generated image URL could not be saved to the Instagram publishing record.");
  return imageUrl;
}

async function enqueuePublishedBlogArticles(env){
  const articles=await serviceRequest(env,"blog_articles?select=id,title,slug,category,excerpt,status,published_at&status=eq.published&order=published_at.asc&limit=1000");
  if(!articles?.length)return {scanned:0,queued:0,reactivated:0};
  const ids=articles.map(article=>article.id);
  const existing=await serviceRequest(env,"blog_social_posts?select=id,article_id,platform,status,last_error&article_id=in.("+ids.map(id=>encodeURIComponent(id)).join(",")+")");
  const byKey=new Map((existing||[]).map(row=>[row.article_id+"|"+row.platform,row]));
  // image_url is NOT NULL in some existing deployments; an empty value is replaced
  // with a generated public JPEG immediately before Instagram publication.
  const imageUrl="";
  const rows=[];
  let reactivated=0;
  for(const article of articles){
    const articleUrl=SITE_ORIGIN+"/blog/"+encodeURIComponent(article.slug);
    const summary=String(article.excerpt||"").trim();
    const caption=withMrSaBrandSignature([String(article.title||"MrSa Property Guide").trim(),summary,"Read the complete guide: "+articleUrl,"#MrSaProperties #PropertyGuides #VelloreRealEstate #TamilNadu"].filter(Boolean).join("\n\n"),2200);
    for(const platform of ["facebook","instagram"]){
      const key=article.id+"|"+platform;
      const prior=byKey.get(key);
      if(prior){
        // Only reopen records explicitly closed by the old cross-platform rule.
        // Historical skipped_existing records and successful posts are untouched.
        if(prior.status==="skipped_single_publication"||prior.status==="skipped_no_media"){
          await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(prior.id)+"&status=eq."+prior.status,{
            method:"PATCH",body:{status:"queued",image_url:imageUrl,next_attempt_at:new Date().toISOString(),attempt_count:0,last_error:null,processing_started_at:null}
          });
          reactivated++;
        }
        continue;
      }
      rows.push({article_id:article.id,platform,caption,image_url:imageUrl,article_url:articleUrl,status:"queued",attempt_count:0,next_attempt_at:new Date().toISOString()});
    }
  }
  if(rows.length)await serviceRequest(env,"blog_social_posts",{method:"POST",prefer:"resolution=ignore-duplicates,return=minimal",body:rows});
  return {scanned:articles.length,queued:rows.length+reactivated,created:rows.length,reactivated};
}

async function publishOneBlogSocialPost(env,platform,articleId){
  const now=new Date().toISOString();
  const articleFilter=articleId?"&article_id=eq."+encodeURIComponent(articleId):"";
  const due=await serviceRequest(env,"blog_social_posts?select=id,article_id,platform,caption,image_url,article_url,attempt_count&platform=eq."+platform+articleFilter+"&status=in.(queued,failed)&attempt_count=lt.5&or=(next_attempt_at.is.null,next_attempt_at.lte."+encodeURIComponent(now)+")&order=created_at.asc&limit=1");
  const selected=due?.[0];
  if(!selected)return {platform,processed:0,empty:true};
  if(selected.image_url&&selected.image_url.endsWith("/mrsa-logo.png"))selected.image_url=null;
  const attempt=(Number(selected.attempt_count)||0)+1;
  const claimed=await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(selected.id)+"&status=in.(queued,failed)",{method:"PATCH",prefer:"return=representation",body:{status:"publishing",attempt_count:attempt,last_attempt_at:now,processing_started_at:now,last_error:null}});
  if(!claimed?.length)return {platform,processed:0,claimed:false};
  let result;
  try{
    if(platform==="instagram")selected.image_url=await ensureBlogSocialImage(env,selected);
    result=platform==="facebook"?await publishFacebook(env,selected):await publishInstagram(env,selected,async containerId=>{
      const saved=await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",prefer:"return=representation",body:{ig_container_id:containerId}});
      if(!saved?.length)throw new Error("Instagram container ID could not be saved to the blog publishing record.");
    });
  }catch(error){
    const message=String(error?.message||"Blog social publishing failed.").slice(0,1000);
    const uncertain=Boolean(error?.uncertain||error?.reviewRequired);
    const retryMinutes=[30,60,120,240];
    await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",body:{status:uncertain?"review_required":"failed",last_error:message,next_attempt_at:uncertain?now:new Date(Date.now()+(retryMinutes[Math.min(attempt-1,3)]||240)*60000).toISOString(),processing_started_at:null}}).catch(()=>{});
    return {platform,processed:1,status:uncertain?"review_required":"failed",error:message,articleId:selected.article_id};
  }
  const patch=platform==="facebook"?{status:"published",fb_media_id:result.mediaId,fb_post_id:result.postId,permalink:result.permalink,published_at:new Date().toISOString(),last_error:null,processing_started_at:null}:{status:"published",ig_container_id:result.containerId,ig_media_id:result.mediaId,permalink:result.permalink,published_at:new Date().toISOString(),last_error:null,processing_started_at:null};
  const saved=await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",prefer:"return=representation",body:patch});
  if(!saved?.length){
    await serviceRequest(env,"blog_social_posts?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",body:{status:"review_required",last_error:"Meta accepted the blog post, but MrSa could not confirm its saved post ID. Verify Meta before retrying.",processing_started_at:null}}).catch(()=>{});
    return {platform,processed:1,published:true,reviewRequired:true,articleId:selected.article_id};
  }
  return {platform,processed:1,published:true,articleId:selected.article_id,permalink:result.permalink||null};
}

async function runBlogSocialPublishing(env){
  if(!env.SUPABASE_SERVICE_ROLE_KEY)return {enabled:false,reason:"service_role_not_configured"};
  const queued=await enqueuePublishedBlogArticles(env);
  const all=await serviceRequest(env,"blog_social_posts?select=id,article_id,platform,status,published_at,last_attempt_at,created_at,attempt_count&order=created_at.asc&limit=5000")||[];
  const indiaDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const indiaDayStart=new Date(indiaDate+"T00:00:00+05:30").toISOString();
  const attemptedToday=all.filter(row=>row.article_id&&((row.published_at&&row.published_at>=indiaDayStart)||(row.last_attempt_at&&row.last_attempt_at>=indiaDayStart)));
  const todayArticle=attemptedToday[0]?.article_id||null;
  const eligible=(row)=>["facebook","instagram"].includes(row.platform)&&["queued","failed"].includes(row.status)&&Number(row.attempt_count||0)<5;
  const unfinished=(id)=>all.some(row=>row.article_id===id&&eligible(row));
  const partiallyAttempted=all.find(row=>row.last_attempt_at&&unfinished(row.article_id))?.article_id||null;
  const nextQueued=all.find(row=>eligible(row))?.article_id||null;
  const articleId=todayArticle||partiallyAttempted||nextQueued;
  if(!articleId)return {enabled:true,queued,published:[],reason:"no_eligible_article"};
  // One guide per India calendar day; that guide may publish once on each network.
  // A successful Facebook post never blocks its Instagram sibling, and vice versa.
  const published=[];
  for(const platform of ["facebook","instagram"]){
    const row=all.find(item=>item.article_id===articleId&&item.platform===platform);
    if(row&&row.status==="published")continue;
    if(row&&!eligible(row))continue;
    const result=await publishOneBlogSocialPost(env,platform,articleId);
    published.push(result);
  }
  return {enabled:true,queued,articleId,published,rule:"one guide per India calendar day; each guide may publish once on Facebook and once on Instagram; duplicate publication on the same platform is prevented"};
}

async function publishOneForPlatform(env,table,platform,{force=false}={}){
  const latest=await serviceRequest(env,"social_automation_settings?select=enabled&id=eq.1&limit=1");
  if(!latest?.[0]?.enabled) return {processed:0,platform,paused:true};

  // Never automatically retry historical failed records. Manual runs may bypass
  // the clock window, but they must still respect the queue due time.
  const dueFilter="&status=in.(draft,approved)&or=(next_attempt_at.is.null,next_attempt_at.lte."+encodeURIComponent(new Date().toISOString())+")";
  const due=await serviceRequest(env,table+"?select=id,listing_id,caption,image_url,attempt_count,created_at,next_attempt_at&auto_generated=eq.true"+dueFilter+"&order=created_at.asc&limit=1000");
  if(!due?.length) return {processed:0,platform,empty:true};

  // Eligibility is checked at send time: the listing must still be approved and have a public HTTPS photo.
  const eligibleIds=await getEligibleAutoPropertyIds(env,due.map(row=>row.listing_id));
  if(!eligibleIds.size) return {processed:0,platform,noEligibleAvailablePlots:true};

  const history=await serviceRequest(env,table+"?select=listing_id,published_at&status=eq.published&published_at=not.is.null&order=published_at.desc&limit=1000");
  const lastPublishedByProperty=new Map();
  for(const row of history||[]){
    if(row.listing_id&&!lastPublishedByProperty.has(row.listing_id)){
      lastPublishedByProperty.set(row.listing_id,new Date(row.published_at).getTime());
    }
  }

  const cooldownMs=15*24*60*60*1000;
  const now=Date.now();
  const candidates=due.filter(row=>{
    if(!eligibleIds.has(row.listing_id)) return false;
    const lastPublished=lastPublishedByProperty.get(row.listing_id);
    return !lastPublished||now-lastPublished>=cooldownMs;
  });
  if(!candidates.length) return {processed:0,platform,noEligibleAfterFifteenDayCooldown:true};

  const selected=[...candidates].sort((a,b)=>
    (lastPublishedByProperty.get(a.listing_id)||0)-(lastPublishedByProperty.get(b.listing_id)||0)||
    new Date(a.created_at||0)-new Date(b.created_at||0)
  )[0];

  const attempt=(Number(selected.attempt_count)||0)+1;
  const claim=await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=in.(draft,approved)&auto_generated=eq.true",{
    method:"PATCH",prefer:"return=representation",
    body:{status:"publishing",attempt_count:attempt,last_attempt_at:new Date().toISOString(),processing_started_at:new Date().toISOString(),last_error:null}
  });
  if(!claim?.length) return {processed:0,platform,claimed:false};

  let result;
  try{
    // Recheck approval and public photo after claiming the row, immediately before contacting Meta.
    const stillEligible=await getEligibleAutoPropertyIds(env,[selected.listing_id]);
    if(!stillEligible.has(selected.listing_id)){
      await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{
        method:"PATCH",
        body:{
          status:"draft",
          attempt_count:Number(selected.attempt_count)||0,
          processing_started_at:null,
          last_error:null,
          next_attempt_at:new Date(Date.now()+15*60*1000).toISOString()
        }
      });
      return {processed:0,platform,skippedMissingPhotoOrUnapproved:true};
    }

    result=platform==="facebook"?await publishFacebook(env,selected):await publishInstagram(env,selected,async containerId=>{
      const saved=await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{
        method:"PATCH",prefer:"return=representation",body:{ig_container_id:containerId}
      });
      if(!saved?.length) throw new Error("Instagram container ID was not saved to the publishing record.");
    });
  }catch(error){
    const message=String(error?.message||"Automatic publishing failed.").slice(0,1000);
    if(error?.uncertain||error?.reviewRequired){
      await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",body:{status:"review_required",last_error:message,next_attempt_at:new Date().toISOString(),processing_started_at:null}}).catch(()=>{});
      return {processed:1,platform,reviewRequired:true,error:message};
    }
    const permanent=/requires a JPEG|permission|not configured|invalid access token|unsupported post|deprecated/i.test(message);
    const retryMinutes=[60,120,180,240];
    const exhausted=attempt>=5||permanent;
    const nextAttempt=new Date(Date.now()+(retryMinutes[Math.min(attempt-1,retryMinutes.length-1)]||240)*60000).toISOString();
    await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",body:{status:exhausted?"failed":"draft",last_error:message,next_attempt_at:nextAttempt,processing_started_at:null}}).catch(()=>{});
    return {processed:1,platform,failed:true,error:message};
  }

  const fields=platform==="facebook"
    ? {status:"published",fb_media_id:result.mediaId,fb_post_id:result.postId,permalink:result.permalink,published_at:new Date().toISOString(),last_error:null,processing_started_at:null,next_attempt_at:new Date().toISOString()}
    : {status:"published",ig_container_id:result.containerId,ig_media_id:result.mediaId,permalink:result.permalink,published_at:new Date().toISOString(),last_error:null,processing_started_at:null,next_attempt_at:new Date().toISOString()};
  try{
    const saved=await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",prefer:"return=representation",body:fields});
    if(!saved?.length) throw new Error("MrSa could not confirm the saved publishing record.");
  }catch(saveError){
    const message=("Meta accepted the post, but MrSa could not confirm the saved post ID. Verify Meta before retrying. "+String(saveError?.message||"")).slice(0,1000);
    await serviceRequest(env,table+"?id=eq."+encodeURIComponent(selected.id)+"&status=eq.publishing",{method:"PATCH",body:{status:"review_required",last_error:message,next_attempt_at:new Date().toISOString(),processing_started_at:null}}).catch(()=>{});
    console.error("Published externally but could not save "+platform+" status for "+selected.id+":",saveError?.message||saveError);
    return {processed:1,platform,published:true,reviewRequired:true};
  }
  return {processed:1,platform,published:true,listingId:selected.listing_id};
}
async function markStalePublishingForReview(env){
  // Intentionally do not mutate stale "publishing" rows automatically.
  // A timeout does not prove Meta rejected the request; it may have published
  // successfully. Keep historical and future uncertain rows unchanged so an
  // administrator can verify Meta before any retry or status transition.
  return 0;
}

async function runSocialAutomation(env,{force=false}={}){
  if(!env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured.");
  const settings=await serviceRequest(env,"social_automation_settings?select=enabled&id=eq.1&limit=1");
  if(!settings?.[0]?.enabled) return {paused:true,processed:0};
  const staleReviewed=await markStalePublishingForReview(env);
  const clock=getIndiaClock();
  if(!force&& (clock.hour<10||clock.hour>=22)) return {quietHours:true,processed:0,staleReviewed};
  if(!force&&clock.minute%15!==0) return {waitingFor15MinuteSlot:true,processed:0,staleReviewed};
  let processed=0;
  for(const [table,platform] of [["facebook_posts","facebook"],["instagram_posts","instagram"]]){
    const result=await publishOneForPlatform(env,table,platform,{force});
    processed+=result.processed||0;
    if(result.paused) return {paused:true,processed};
  }
  return {paused:false,processed,staleReviewed,forced:force,timezone:"Asia/Kolkata",publishingWindow:force?"manual administrator run":"10:00-22:00",intervalMinutes:15,cycleDays:15,priority:"property_rotation"};
}

async function checkMetaToken(token,expectedId,platform){
  if(!token||!expectedId) return {status:"NOT_CONFIGURED",message:"Add the required Cloudflare credentials."};
  const endpoint=new URL("https://graph.facebook.com/"+API_VERSION+"/"+encodeURIComponent(expectedId));
  endpoint.searchParams.set("fields",platform==="facebook"?"id,name":"id,username");
  endpoint.searchParams.set("access_token",token);
  let response,data;
  try{
    response=await fetch(endpoint.toString(),{headers:{Accept:"application/json"}});
    data=await response.json().catch(()=>({}));
  }catch{
    return {status:"CHECK_FAILED",message:"Could not reach Meta. Check the connection and try again."};
  }
  if(response.ok&&!data.error&&String(data.id)===String(expectedId)){
    return {status:"LIVE",name:data.name||data.username||null,id:String(data.id),message:"Meta accepted the token and confirmed the account."};
  }
  const metaError=data?.error||{};
  const code=Number(metaError.code);
  const subcode=Number(metaError.error_subcode);
  if(code===190||[463,467].includes(subcode)){
    return {status:"EXPIRED",message:"Meta rejected this token as expired or invalid. Generate a fresh token and update the Cloudflare secret."};
  }
  if(code===10||code===200||code===100){
    return {status:"ACTION_REQUIRED",message:String(metaError.message||"The token is valid but does not have the required account access or permissions.").slice(0,300)};
  }
  return {status:"CHECK_FAILED",message:String(metaError.message||"Meta could not verify this account. Check the Page/account ID and permissions.").slice(0,300)};
}
async function checkMetaPublishingPermissions(env,token,platform){
  if(!String(env.META_APP_ID||"").trim()||!String(env.META_APP_SECRET||"").trim()){
    return {status:"UNVERIFIED",message:"Account access is valid, but publishing permissions are not verified. Add META_APP_ID and META_APP_SECRET as Cloudflare secrets to enable a read-only Meta permission check."};
  }
  const endpoint=new URL("https://graph.facebook.com/"+API_VERSION+"/debug_token");
  endpoint.searchParams.set("input_token",token);
  endpoint.searchParams.set("access_token",String(env.META_APP_ID).trim()+"|"+String(env.META_APP_SECRET).trim());
  let response,data;
  try{
    response=await fetch(endpoint.toString(),{headers:{Accept:"application/json"}});
    data=await response.json().catch(()=>({}));
  }catch{
    return {status:"CHECK_FAILED",message:"Could not verify Meta publishing permissions. Try again later."};
  }
  if(!response.ok||data.error){
    const error=data?.error||{};
    if(Number(error.code)===190)return {status:"EXPIRED",message:"Meta rejected the token during the permission check."};
    return {status:"CHECK_FAILED",message:String(error.message||"Meta could not inspect this token. Check that the app ID and app secret belong to the app that issued the token.").slice(0,300)};
  }
  const tokenData=data.data||{};
  if(tokenData.is_valid===false)return {status:"EXPIRED",message:"Meta reports that this access token is invalid or expired."};
  if(tokenData.app_id&&String(tokenData.app_id)!==String(env.META_APP_ID).trim()){
    return {status:"ACTION_REQUIRED",message:"The saved token was issued by a different Meta app than META_APP_ID."};
  }
  const scopes=new Set([
    ...(Array.isArray(tokenData.scopes)?tokenData.scopes:[]),
    ...(Array.isArray(tokenData.granular_scopes)?tokenData.granular_scopes.map(item=>item?.scope).filter(Boolean):[])
  ]);
  const required=platform==="facebook"
    ? ["pages_manage_posts","pages_read_engagement","pages_show_list"]
    : ["instagram_basic","instagram_content_publish","pages_read_engagement","pages_show_list"];
  if(!scopes.size)return {status:"ACTION_REQUIRED",message:"Meta validated the token but returned no permission scopes. Recheck the app/token pairing and granted permissions."};
  const missing=required.filter(permission=>!scopes.has(permission));
  if(missing.length)return {status:"ACTION_REQUIRED",message:"Missing required permission(s): "+missing.join(", ")+". Re-authorize the app with these permissions.",missing};
  return {status:"VERIFIED",required,granted:required};
}
async function checkPlatformConnection(env,token,expectedId,platform){
  const account=await checkMetaToken(token,expectedId,platform);
  if(account.status!=="LIVE")return {...account,accountStatus:account.status,publishing:{status:"NOT_CHECKED",message:"Publishing permissions were not checked because account access failed."}};
  const publishing=await checkMetaPublishingPermissions(env,token,platform);
  const status=publishing.status==="VERIFIED"?"LIVE":publishing.status==="ACTION_REQUIRED"||publishing.status==="EXPIRED"?"ACTION_REQUIRED":"PUBLISH_PERMISSION_UNVERIFIED";
  return {...account,accountStatus:"LIVE",publishing,status,message:publishing.status==="VERIFIED"?"Meta confirmed account access and the required publishing permissions.":publishing.message};
}
async function checkSocialConnections(env){
  const [facebook,instagram]=await Promise.all([
    checkPlatformConnection(env,String(env.FACEBOOK_PAGE_ACCESS_TOKEN||"").trim(),String(env.FACEBOOK_PAGE_ID||"").trim(),"facebook"),
    checkPlatformConnection(env,String(env.INSTAGRAM_ACCESS_TOKEN||"").trim(),String(env.INSTAGRAM_ACCOUNT_ID||"").trim(),"instagram")
  ]);
  return {checkedAt:new Date().toISOString(),facebook,instagram,permissionCheck:"read_only_meta_debug_token"};
}


const YOUTUBE_OAUTH_REDIRECT_URI = "https://mrsa.mrsaproperties.workers.dev/api/youtube/oauth/callback";
const YOUTUBE_OAUTH_SCOPE = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube.force-ssl"
].join(" ");
const YOUTUBE_OAUTH_STATE_COOKIE = "mrsa_youtube_oauth_state";

function youtubeOAuthResponse(body,status=200,headers={}){
  return new Response(body,{status,headers:{
    "Content-Type":"text/html; charset=utf-8",
    "Cache-Control":"no-store, no-cache, must-revalidate",
    "Pragma":"no-cache",
    "Referrer-Policy":"no-referrer",
    "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    ...headers
  }});
}
function youtubeOAuthCookie(request){
  const raw=request.headers.get("Cookie")||"";
  const item=raw.split(";").map(part=>part.trim()).find(part=>part.startsWith(YOUTUBE_OAUTH_STATE_COOKIE+"="));
  return item?item.slice(YOUTUBE_OAUTH_STATE_COOKIE.length+1):"";
}
function clearYoutubeOAuthCookie(){
  return YOUTUBE_OAUTH_STATE_COOKIE+"=; Path=/api/youtube/oauth; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
}
function youtubeOAuthMessage(title,message,status=400){
  return youtubeOAuthResponse("<!doctype html><html><head><meta charset=\"utf-8\"><title>"+escapeHtml(title)+"</title></head><body><h1>"+escapeHtml(title)+"</h1><p>"+escapeHtml(message)+"</p><p>You can close this tab and return to MrSa Properties.</p></body></html>",status,{"Set-Cookie":clearYoutubeOAuthCookie()});
}
async function handleYouTubeOAuth(request,env){
  const url=new URL(request.url);
  if(request.method!=="GET") return youtubeOAuthResponse("<!doctype html><title>Method not allowed</title><h1>Method not allowed</h1>",405,{"Allow":"GET"});
  if(url.pathname==="/api/youtube/oauth/start"){
    if(!String(env.YOUTUBE_CLIENT_ID||"").trim()||!String(env.YOUTUBE_CLIENT_SECRET||"").trim()){
      return youtubeOAuthResponse("<!doctype html><title>Configuration required</title><h1>YouTube OAuth is not configured</h1><p>Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET as Cloudflare Worker secrets, then try again.</p>",503);
    }
    const bytes=crypto.getRandomValues(new Uint8Array(32));
    const state=Array.from(bytes,value=>value.toString(16).padStart(2,"0")).join("");
    const authorize=new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authorize.searchParams.set("client_id",String(env.YOUTUBE_CLIENT_ID).trim());
    authorize.searchParams.set("redirect_uri",YOUTUBE_OAUTH_REDIRECT_URI);
    authorize.searchParams.set("response_type","code");
    authorize.searchParams.set("scope",YOUTUBE_OAUTH_SCOPE);
    authorize.searchParams.set("access_type","offline");
    authorize.searchParams.set("prompt","consent");
    authorize.searchParams.set("include_granted_scopes","true");
    authorize.searchParams.set("state",state);
    return new Response(null,{status:302,headers:{
      "Location":authorize.toString(),
      "Cache-Control":"no-store",
      "Referrer-Policy":"no-referrer",
      "Set-Cookie":YOUTUBE_OAUTH_STATE_COOKIE+"="+state+"; Path=/api/youtube/oauth; Max-Age=600; HttpOnly; Secure; SameSite=Lax"
    }});
  }
  if(url.pathname==="/api/youtube/oauth/callback"){
    const googleError=url.searchParams.get("error");
    if(googleError) return youtubeOAuthMessage("YouTube authorization not completed","Google returned: "+googleError+". No token was saved.",400);
    const returnedState=url.searchParams.get("state")||"";
    const cookieState=youtubeOAuthCookie(request);
    if(!returnedState||!cookieState||returnedState!==cookieState){
      return youtubeOAuthMessage("Authorization check failed","The OAuth state did not match. This protects your account against forged callbacks. Start authorization again.",400);
    }
    const code=url.searchParams.get("code");
    if(!code) return youtubeOAuthMessage("Authorization code missing","Google did not return an authorization code. Start authorization again.",400);
    if(!String(env.YOUTUBE_CLIENT_ID||"").trim()||!String(env.YOUTUBE_CLIENT_SECRET||"").trim()){
      return youtubeOAuthMessage("Worker configuration missing","Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET as Cloudflare Worker secrets, then start authorization again.",503);
    }
    const tokenParams=new URLSearchParams({
      code,
      client_id:String(env.YOUTUBE_CLIENT_ID).trim(),
      client_secret:String(env.YOUTUBE_CLIENT_SECRET).trim(),
      redirect_uri:YOUTUBE_OAUTH_REDIRECT_URI,
      grant_type:"authorization_code"
    });
    let tokenResponse,tokenData;
    try{
      tokenResponse=await fetch("https://oauth2.googleapis.com/token",{
        method:"POST",
        headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},
        body:tokenParams.toString()
      });
      tokenData=await tokenResponse.json().catch(()=>({}));
    }catch{
      return youtubeOAuthMessage("Google token exchange failed","Could not contact Google's token service. No token was saved; please retry.",502);
    }
    if(!tokenResponse.ok||tokenData.error){
      const reason=tokenData.error==="invalid_grant"?"Google rejected this authorization code. It may have expired or already been used. Start authorization again.":"Google could not exchange the authorization code. Check the OAuth client configuration and redirect URI, then retry.";
      return youtubeOAuthMessage("Google token exchange failed",reason,502);
    }
    if(!tokenData.refresh_token){
      return youtubeOAuthMessage("Refresh token not returned","Google authorized the request but did not issue a refresh token. Revoke the existing MrSa YouTube Automation grant in your Google Account security settings, then start authorization again with consent.",409);
    }
    const refreshToken=String(tokenData.refresh_token);
    const html="<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>MrSa YouTube authorization complete</title></head><body><h1>MrSa YouTube authorization complete</h1><p>Google issued a refresh token. Copy it now and add it to Cloudflare as the secret <strong>YOUTUBE_REFRESH_TOKEN</strong>. This page is not stored by MrSa; do not share it or take a screenshot showing the token.</p><textarea readonly rows=\"5\" cols=\"80\" autocomplete=\"off\" spellcheck=\"false\">"+escapeHtml(refreshToken)+"</textarea><p>After saving the Cloudflare secret, close this page. The refresh token is shown only in this response and is not written to application logs or the database.</p></body></html>";
    return youtubeOAuthResponse(html,200,{"Set-Cookie":clearYoutubeOAuthCookie()});
  }
  return youtubeOAuthResponse("<!doctype html><title>Not found</title><h1>YouTube OAuth route not found</h1>",404);
}

async function checkYouTubeConnection(env){
  const clientId=String(env.YOUTUBE_CLIENT_ID||"").trim();
  const clientSecret=String(env.YOUTUBE_CLIENT_SECRET||"").trim();
  const refreshToken=String(env.YOUTUBE_REFRESH_TOKEN||"").trim();
  const configuredChannelId=String(env.YOUTUBE_CHANNEL_ID||"").trim();
  if(!clientId||!clientSecret||!refreshToken) return {status:"NOT_CONFIGURED",message:"Add YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET and YOUTUBE_REFRESH_TOKEN as Cloudflare secrets."};
  let tokenResponse,tokenData;
  try{
    tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","Accept":"application/json"},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:"refresh_token"}).toString()});
    tokenData=await tokenResponse.json().catch(()=>({}));
  }catch{return {status:"CHECK_FAILED",message:"Could not contact Google's token service. Try again."};}
  if(!tokenResponse.ok||!tokenData.access_token){
    const expired=tokenData.error==="invalid_grant";
    return {status:expired?"ACTION_REQUIRED":"CHECK_FAILED",message:expired?"Google rejected the saved refresh token. Reconnect YouTube authorization.":"Google could not refresh the YouTube access token. Check OAuth configuration and consent."};
  }
  let channelResponse,channelData;
  try{
    const endpoint=new URL("https://www.googleapis.com/youtube/v3/channels");endpoint.searchParams.set("part","snippet");endpoint.searchParams.set("mine","true");
    channelResponse=await fetch(endpoint.toString(),{headers:{Authorization:"Bearer "+tokenData.access_token,Accept:"application/json"}});
    channelData=await channelResponse.json().catch(()=>({}));
  }catch{return {status:"CHECK_FAILED",message:"Could not contact the YouTube Data API. Try again."};}
  if(!channelResponse.ok){
    const reason=channelData.error?.errors?.[0]?.reason||"";
    return {status:"ACTION_REQUIRED",message:reason==="insufficientPermissions"?"The connected Google account has not granted the required YouTube upload permission. Reconnect and grant access.":"YouTube could not verify channel access. Check API enablement, OAuth consent and channel permissions."};
  }
  const channel=channelData.items?.[0];
  if(!channel)return {status:"ACTION_REQUIRED",message:"Google authorization succeeded, but no YouTube channel was returned for this Google account."};
  const channelId=String(channel.id||""),matches=!configuredChannelId||configuredChannelId===channelId;
  return {status:matches?"LIVE":"CHANNEL_MISMATCH",message:matches?"Refresh token and YouTube channel access verified.":"The connected Google account's channel does not match YOUTUBE_CHANNEL_ID.",channel:{id:channelId,title:channel.snippet?.title||"YouTube channel"},checkedAt:new Date().toISOString()};
}



async function youtubeAccessToken(env){
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:String(env.YOUTUBE_CLIENT_ID||""),client_secret:String(env.YOUTUBE_CLIENT_SECRET||""),refresh_token:String(env.YOUTUBE_REFRESH_TOKEN||""),grant_type:"refresh_token"}).toString()});const d=await r.json().catch(()=>({}));if(!r.ok||!d.access_token)throw new Error(d.error_description||d.error||"YouTube token refresh failed.");return d.access_token;
}
async function youtubeApi(token,path,params={}){const u=new URL("https://www.googleapis.com/youtube/v3/"+path);for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));const r=await fetch(u.toString(),{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error?.message||"YouTube Data API request failed.");return d;}
function isFacebookPropertyLead(v){return /(available|availability|price|rate|cost|budget|size|sqft|square feet|location|where|address|contact|phone|mobile|number|interested|details|plot|land|property|site visit|விலை|ரேட்|எவ்வளவு|அளவு|சைஸ்|இடம்|எங்கே|முகவரி|தொடர்பு|போன்|மொபைல்|நம்பர்|எண்|விவரம்|கிடைக்குமா|இருக்கா|நிலம்|மனை|பிளாட்|சைட்|வாங்க)/i.test(String(v||""));}
async function facebookGraphGet(env,path,params={}){
 const token=String(env.FACEBOOK_PAGE_ACCESS_TOKEN||"").trim();
 if(!token)throw new Error("Facebook comment reading needs FACEBOOK_PAGE_ACCESS_TOKEN in Cloudflare Worker secrets.");
 const u=new URL("https://graph.facebook.com/"+(env.FACEBOOK_GRAPH_API_VERSION||API_VERSION)+"/"+String(path));
 for(const [k,v] of Object.entries({...params,access_token:token}))u.searchParams.set(k,String(v));
 const r=await fetch(u.toString(),{headers:{Accept:"application/json"}}),d=await r.json().catch(()=>({}));
 if(!r.ok||d.error){const e=d.error||{};if([10,200].includes(Number(e.code)))throw new Error("Meta denied comment access. Grant pages_read_engagement and pages_read_user_content, regenerate the Page token with these permissions, update FACEBOOK_PAGE_ACCESS_TOKEN in Cloudflare and redeploy. "+String(e.message||"").slice(0,180));if(Number(e.code)===190)throw new Error("Facebook Page token is expired or invalid. Refresh it in Cloudflare. "+String(e.message||"").slice(0,150));throw new Error("Facebook Graph API: "+String(e.message||"Comment sync failed").slice(0,300));}
 return d;
}
async function syncFacebookCommentLeads(env){
 if(!env.SUPABASE_SERVICE_ROLE_KEY)throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured.");
 const pageId=String(env.FACEBOOK_PAGE_ID||"").trim();if(!pageId)throw new Error("FACEBOOK_PAGE_ID is missing from Cloudflare Worker variables.");
 const checkedAt=new Date().toISOString(),cutoff=Date.now()-30*86400000;let scanned=0,detected=0,saved=0,postsScanned=0,skippedOld=0;
 try{
  const page=await facebookGraphGet(env,pageId,{fields:"id,name"});
  const postData=await facebookGraphGet(env,pageId+"/posts",{fields:"id,message,permalink_url,created_time",limit:20});
  for(const post of postData.data||[]){
   if(post.created_time&&new Date(post.created_time).getTime()<cutoff)continue;
   postsScanned++;
   const comments=await facebookGraphGet(env,post.id+"/comments",{fields:"id,message,from,created_time,permalink_url",filter:"stream",limit:100});
   for(const c of comments.data||[]){
    scanned++;const txt=String(c.message||"").trim(),published=c.created_time||null;
    if(published&&new Date(published).getTime()<cutoff){skippedOld++;continue;}
    if(!txt||!isFacebookPropertyLead(txt))continue;
    detected++;
    const persisted=await serviceRequest(env,"facebook_comment_leads?on_conflict=comment_id",{method:"POST",prefer:"resolution=merge-duplicates,return=representation",body:{
     comment_id:c.id,post_id:post.id,post_message:String(post.message||"").slice(0,2000),post_url:post.permalink_url||null,
     comment_url:c.permalink_url||post.permalink_url||null,author_name:c.from?.name||"Facebook user",author_id:c.from?.id||null,
     comment_text:txt,comment_published_at:published
    }});
    if(!Array.isArray(persisted)||!persisted.some(row=>String(row.comment_id)===String(c.id)))throw new Error("Facebook detected a potential enquiry but Supabase did not confirm saving comment "+String(c.id)+". Check facebook_comment_leads table and database permissions.");
    saved++;
   }
  }
  const result={status:"success",page:page.name||"Facebook Page",postsScanned,scanned,matched:detected,saved,skippedOld,checkedAt};
  await serviceRequest(env,"facebook_comment_sync_state?id=eq.1",{method:"PATCH",body:{last_sync_at:checkedAt,last_sync_status:"success",last_sync_message:"Scanned "+scanned+" comments across "+postsScanned+" recent Page posts; detected "+detected+" potential enquiries and confirmed "+saved+" saved/upserted in the dashboard database."}}).catch(()=>{});
  return result;
 }catch(error){
  await serviceRequest(env,"facebook_comment_sync_state?id=eq.1",{method:"PATCH",body:{last_sync_at:checkedAt,last_sync_status:"failed",last_sync_message:"Sync failed after scanning "+scanned+" comments; "+detected+" potential enquiries detected and "+saved+" confirmed saved. "+String(error?.message||"Facebook comment sync failed").slice(0,700)}}).catch(()=>{});
  throw error;
 }
}

async function instagramGraphGet(env,path,params={}){
 const token=String(env.INSTAGRAM_ACCESS_TOKEN||"").trim();
 if(!token)throw new Error("Instagram comment reading needs INSTAGRAM_ACCESS_TOKEN in Cloudflare Worker secrets.");
 const u=new URL("https://graph.facebook.com/"+(env.INSTAGRAM_GRAPH_API_VERSION||API_VERSION)+"/"+String(path));
 for(const [k,v] of Object.entries({...params,access_token:token}))u.searchParams.set(k,String(v));
 const r=await fetch(u.toString(),{headers:{Accept:"application/json"}}),d=await r.json().catch(()=>({}));
 if(!r.ok||d.error){
  const e=d.error||{};
  if([10,200].includes(Number(e.code)))throw new Error("Meta denied Instagram comment access. Add instagram_manage_comments to the Meta app, grant it to the MrSa Instagram account, regenerate the Instagram/Facebook Login token with this permission, and update INSTAGRAM_ACCESS_TOKEN in Cloudflare. "+String(e.message||"").slice(0,180));
  if(Number(e.code)===190)throw new Error("Instagram access token is expired or invalid. Verify the token in Cloudflare. "+String(e.message||"").slice(0,150));
  throw new Error("Instagram Graph API: "+String(e.message||"Comment sync failed").slice(0,300));
 }
 return d;
}
async function syncInstagramCommentLeads(env){
 if(!env.SUPABASE_SERVICE_ROLE_KEY)throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured.");
 const accountId=String(env.INSTAGRAM_ACCOUNT_ID||"").trim();if(!accountId)throw new Error("INSTAGRAM_ACCOUNT_ID is missing from Cloudflare Worker variables.");
 const checkedAt=new Date().toISOString(),cutoff=Date.now()-30*86400000;let scanned=0,detected=0,saved=0,mediaScanned=0,skippedOld=0,skippedOwn=0;
 try{
  const account=await instagramGraphGet(env,accountId,{fields:"id,username"});
  const ownUsername=String(account.username||"").trim().replace(/^@/,"").toLowerCase();
  const mediaData=await instagramGraphGet(env,accountId+"/media",{fields:"id,caption,permalink,timestamp,media_type",limit:20});
  for(const media of mediaData.data||[]){
   if(media.timestamp&&new Date(media.timestamp).getTime()<cutoff)continue;
   mediaScanned++;
   let page=await instagramGraphGet(env,media.id+"/comments",{fields:"id,text,timestamp,username",limit:100});
   let pageCount=0;
   while(page&&pageCount<5){
    for(const c of page.data||[]){
     scanned++;const txt=String(c.text||"").trim(),published=c.timestamp||null;
     if(published&&new Date(published).getTime()<cutoff){skippedOld++;continue;}
     if(ownUsername&&String(c.username||"").trim().replace(/^@/,"").toLowerCase()===ownUsername){skippedOwn++;continue;}
     if(!txt||!isFacebookPropertyLead(txt))continue;
     detected++;
     const persisted=await serviceRequest(env,"instagram_comment_leads?on_conflict=comment_id",{method:"POST",prefer:"resolution=merge-duplicates,return=representation",body:{
      comment_id:c.id,media_id:media.id,media_caption:String(media.caption||"").slice(0,2000),media_url:media.permalink||null,
      comment_url:media.permalink||null,author_name:c.username||"Instagram user",comment_text:txt,comment_published_at:published
     }});
     if(!Array.isArray(persisted)||!persisted.some(row=>String(row.comment_id)===String(c.id)))throw new Error("Instagram detected a potential enquiry but Supabase did not confirm saving comment "+String(c.id)+". Check instagram_comment_leads table and database permissions.");
     saved++;
    }
    pageCount++;
    if(!page.paging?.next||pageCount>=5)break;
    const nextUrl=new URL(page.paging.next);
    const nextResponse=await fetch(nextUrl.toString(),{headers:{Accept:"application/json"}});
    page=await nextResponse.json().catch(()=>({}));
    if(!nextResponse.ok||page.error)throw new Error("Instagram comments pagination failed: "+String(page.error?.message||nextResponse.statusText).slice(0,250));
   }
  }
  const result={status:"success",account:account.username||"Instagram account",mediaScanned,scanned,matched:detected,saved,skippedOld,skippedOwn,checkedAt};
  await serviceRequest(env,"instagram_comment_sync_state?id=eq.1",{method:"PATCH",body:{last_sync_at:checkedAt,last_sync_status:"success",last_sync_message:"Scanned "+scanned+" comments across "+mediaScanned+" recent Instagram posts; skipped "+skippedOwn+" comments from the connected business account; detected "+detected+" customer enquiries and confirmed "+saved+" saved/upserted in the dashboard database."}}).catch(()=>{});
  return result;
 }catch(error){
  await serviceRequest(env,"instagram_comment_sync_state?id=eq.1",{method:"PATCH",body:{last_sync_at:checkedAt,last_sync_status:"failed",last_sync_message:"Sync failed after scanning "+scanned+" comments; "+detected+" potential enquiries detected and "+saved+" confirmed saved. "+String(error?.message||"Instagram comment sync failed").slice(0,700)}}).catch(()=>{});
  throw error;
 }
}


function isYoutubePropertyLead(v){return /(available|availability|price|rate|cost|budget|size|sq\.?\s*ft|sqft|location|where|address|contact|phone|mobile|number|interested|details|plot|land|property|site visit|விலை|ரேட்|எவ்வளவு|அளவு|சைஸ்|இடம்|எங்கே|முகவரி|தொடர்பு|போன்|மொபைல்|நம்பர்|எண்|விவரம்|கிடைக்குமா|இருக்கா|நிலம்|மனை|பிளாட்|சைட்|வாங்க)/i.test(String(v||"").toLowerCase());}
async function syncYoutubeCommentLeads(env){
 if(!env.SUPABASE_SERVICE_ROLE_KEY)throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured.");
 const token=await youtubeAccessToken(env);const ch=await youtubeApi(token,"channels",{part:"contentDetails,snippet",mine:"true",maxResults:1});const channel=ch.items?.[0];if(!channel)throw new Error("No YouTube channel is available for this Google account.");
 const uploads=channel.contentDetails?.relatedPlaylists?.uploads;if(!uploads)throw new Error("YouTube uploads playlist was not found.");
 const videos=await youtubeApi(token,"playlistItems",{part:"snippet,contentDetails",playlistId:uploads,maxResults:20});let scanned=0,matched=0,skippedOld=0;const cutoff=Date.now()-30*86400000;
 for(const item of videos.items||[]){const videoId=item.contentDetails?.videoId;if(!videoId)continue;let threads;try{threads=await youtubeApi(token,"commentThreads",{part:"snippet",videoId,maxResults:100,order:"time",textFormat:"plainText"});}catch(e){if(/disabled comments|commentsDisabled/i.test(e.message))continue;throw e;}
  for(const thread of threads.items||[]){scanned++;const c=thread.snippet?.topLevelComment,s=c?.snippet||{},txt=String(s.textDisplay||s.textOriginal||"").trim(),published=s.publishedAt||null;if(published&&new Date(published).getTime()<cutoff){skippedOld++;continue;}if(!txt||!isYoutubePropertyLead(txt))continue;matched++;
   await serviceRequest(env,"youtube_comment_leads?on_conflict=comment_id",{method:"POST",prefer:"resolution=merge-duplicates,return=minimal",body:{comment_id:c.id,video_id:videoId,video_title:item.snippet?.title||"YouTube video",video_url:"https://www.youtube.com/watch?v="+videoId,author_name:s.authorDisplayName||"YouTube user",author_channel_id:s.authorChannelId?.value||null,comment_text:txt,comment_published_at:published,comment_updated_at:s.updatedAt||published}});
  }
 }
 const result={status:"success",channel:channel.snippet?.title||"YouTube channel",scanned,matched,skippedOld,checkedAt:new Date().toISOString()};
 await serviceRequest(env,"youtube_comment_sync_state?id=eq.1",{method:"PATCH",body:{last_sync_at:result.checkedAt,last_sync_status:"success",last_sync_message:"Scanned "+scanned+" comments; imported "+matched+" property enquiries."}}).catch(()=>{});return result;
}

const DAILY_CONTENT_TOPICS = [
  {key:"buyer-document-check",title:"Before buying a plot, check the documents",body:"Before paying an advance, verify the parent documents, patta, survey details, layout approval and access road. Visit the site and confirm the details with the relevant authorities. சொத்து வாங்கும் முன் ஆவணங்களை சரிபார்க்கவும்."},
  {key:"vellore-locality",title:"Know the locality before choosing a property",body:"Compare road access, nearby schools, hospitals, transport and everyday facilities before choosing a location. Visit the area at different times and understand the surroundings. இடத்தை நேரில் பார்த்து முடிவு செய்யுங்கள்."},
  {key:"site-visit",title:"Why a property site visit matters",body:"Photos are only a starting point. During a site visit, check boundaries, road width, surroundings and the exact location against the documents. நேரில் சென்று பார்த்து உறுதி செய்யுங்கள்."},
  {key:"budget-planning",title:"Plan your complete property-buying budget",body:"Along with the property price, plan for registration, documentation, legal verification and any site-development costs. Keep a clear written estimate before committing."},
  {key:"approval-awareness",title:"Understand layout approval before you buy",body:"Ask for the relevant layout approval details and verify them with the issuing authority. Do not rely only on verbal assurances or promotional material. அனுமதி விவரங்களை உறுதி செய்யுங்கள்."},
  {key:"family-location",title:"Choose a location that works for your family",body:"Think about your daily commute, essential services, road connectivity and future needs. A good property decision starts with checking how the location fits your life."},
  {key:"weekly-property-checklist",title:"Your weekly property search checklist",body:"Shortlist locations, compare approved options, review documents, plan a site visit and write down every question before you pay. Take time to verify each detail."}
];
function indiaDateKey(date=new Date()){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
  return values.year+"-"+values.month+"-"+values.day;
}
async function generateDailyContentPost(env){
  const settings=await serviceRequest(env,"social_automation_settings?select=enabled&id=eq.1&limit=1");
  if(!settings?.[0]?.enabled)return {created:false,reason:"social_automation_paused"};
  const today=indiaDateKey();
  const existing=await serviceRequest(env,"daily_content_posts?select=id,publish_date,facebook_status,instagram_status&publish_date=eq."+today+"&limit=1");
  if(existing?.length)return {created:false,alreadyExists:true,id:existing[0].id,publishDate:today};
  const listings=await serviceRequest(env,"listings?select=id,title,city,locality,availability_status,images:listing_images(url)&status=eq.approved&availability_status=eq.available&order=created_at.desc&limit=100");
  const candidates=(listings||[]).map(item=>({...item,publicImage:(item.images||[]).find(image=>String(image.url||"").startsWith("https://"))?.url})).filter(item=>item.id&&item.publicImage);
  if(!candidates.length)return {created:false,reason:"no_approved_listing_with_public_https_photo"};
  const dayNumber=Number(today.replaceAll("-",""));
  const listing=candidates[dayNumber%candidates.length];
  const topic=DAILY_CONTENT_TOPICS[dayNumber%DAILY_CONTENT_TOPICS.length];
  const propertyUrl="https://mrsa.mrsaproperties.workers.dev/property/"+encodeURIComponent(listing.id);
  const location=[listing.locality,listing.city].filter(Boolean).join(", ")||"Vellore region";
  const caption=withMrSaBrandSignature(topic.title+"\n\n"+topic.body+"\n\nMrSa property spotlight: "+String(listing.title||"Approved property")+" · "+location+".\nExplore property details: "+propertyUrl+"\n\nVerify documents and visit the site before making a decision.\n\n#MrSaProperties #VelloreRealEstate #PropertyAwareness #TamilNadu",5000);
  const rows=await serviceRequest(env,"daily_content_posts",{method:"POST",prefer:"return=representation",body:{
    publish_date:today,topic_key:topic.key,title:topic.title,caption,image_url:listing.publicImage,website_url:propertyUrl,listing_id:listing.id,scheduled_at:new Date().toISOString(),
    facebook_status:"queued",instagram_status:"queued"
  }});
  return {created:true,id:rows?.[0]?.id||null,publishDate:today,topic:topic.key,listingId:listing.id};
}
async function publishDailyContentForPlatform(env,platform){
  const statusField=platform+"_status";
  const attemptField=platform+"_attempt_count";
  const lastAttemptField=platform+"_last_attempt_at";
  const errorField=platform+"_last_error";
  const now=new Date().toISOString();
  const due=await serviceRequest(env,"daily_content_posts?select=id,listing_id,caption,image_url,website_url,"+attemptField+"&"+statusField+"=eq.queued&scheduled_at=lte."+encodeURIComponent(now)+"&order=scheduled_at.asc&limit=100");
  if(!due?.length)return {platform,processed:0,empty:true};
  // A listing can become sold after a daily post was queued. Only select records whose
  // current database status is approved AND whose availability is still available.
  const listingIds=[...new Set(due.map(row=>row.listing_id).filter(Boolean))];
  const eligibleRows=listingIds.length?await serviceRequest(env,"listings?select=id,status,availability_status&id=in.("+listingIds.map(id=>encodeURIComponent(id)).join(",")+")&status=eq.approved&availability_status=eq.available"):[];
  const eligibleListingIds=new Set((eligibleRows||[]).map(row=>row.id));
  const selected=due.find(row=>eligibleListingIds.has(row.listing_id));
  if(!selected)return {platform,processed:0,skippedIneligible:due.length,reason:"queued_content_has_no_currently_available_approved_listing"};
  const attempt=(Number(selected[attemptField])||0)+1;
  const claimed=await serviceRequest(env,"daily_content_posts?id=eq."+encodeURIComponent(selected.id)+"&"+statusField+"=eq.queued",{method:"PATCH",prefer:"return=representation",body:{
    [statusField]:"publishing",[attemptField]:attempt,[lastAttemptField]:now,[errorField]:null
  }});
  if(!claimed?.length)return {platform,processed:0,claimed:false};
  let externalAccepted=false;
  try{
    // Final live check after claiming the queue row and immediately before Meta.
    const latestListing=await serviceRequest(env,"listings?select=id,status,availability_status&id=eq."+encodeURIComponent(selected.listing_id)+"&status=eq.approved&availability_status=eq.available&limit=1");
    if(!latestListing?.length){
      await serviceRequest(env,"daily_content_posts?id=eq."+encodeURIComponent(selected.id),{method:"PATCH",body:{
        [statusField]:"cancelled",[errorField]:"Promotion stopped because this property is no longer available (sold or not approved)."
      }});
      return {platform,processed:0,cancelled:true,reason:"property_sold_or_not_approved",id:selected.id};
    }
    // Daily content stores its destination in website_url; the shared Facebook publisher expects article_url.
    const publishPayload=platform==="facebook"?{...selected,article_url:selected.website_url}:selected;
    const result=platform==="facebook"?await publishFacebook(env,publishPayload):await publishInstagram(env,selected);
    externalAccepted=true;
    const publishedAt=new Date().toISOString();
    const patch=platform==="facebook"
      ? {facebook_status:"published",facebook_post_id:result.postId,facebook_permalink:result.permalink,facebook_published_at:publishedAt,facebook_last_error:null}
      : {instagram_status:"published",instagram_media_id:result.mediaId,instagram_permalink:result.permalink,instagram_published_at:publishedAt,instagram_last_error:null};
    const saved=await serviceRequest(env,"daily_content_posts?id=eq."+encodeURIComponent(selected.id),{method:"PATCH",prefer:"return=representation",body:patch});
    if(!saved?.length)throw new Error("Meta accepted the daily content post, but MrSa could not save the publishing result.");
    return {platform,processed:1,published:true,id:selected.id,permalink:result.permalink||null};
  }catch(error){
    const message=String(error?.message||"Daily content publishing failed.").slice(0,1000);
    const failureStatus=(error?.uncertain||externalAccepted)?"review_required":"failed";
    await serviceRequest(env,"daily_content_posts?id=eq."+encodeURIComponent(selected.id),{method:"PATCH",body:{
      [statusField]:failureStatus,[errorField]:message,[lastAttemptField]:new Date().toISOString()
    }}).catch(()=>{});
    return {platform,processed:1,status:failureStatus,error:message,id:selected.id};
  }
}
async function runDailyContentAutomation(env){
  if(!env.SUPABASE_SERVICE_ROLE_KEY)return {enabled:false,reason:"service_role_not_configured"};
  const settings=await serviceRequest(env,"social_automation_settings?select=enabled&id=eq.1&limit=1");
  if(!settings?.[0]?.enabled)return {enabled:false,reason:"social_automation_paused"};
  const clock=getIndiaClock();
  if(clock.hour<10||clock.hour>=22)return {enabled:true,quietHours:true,published:[]};
  const generated=await generateDailyContentPost(env);
  const facebook=await publishDailyContentForPlatform(env,"facebook");
  const instagram=await publishDailyContentForPlatform(env,"instagram");
  return {enabled:true,generated,published:[facebook,instagram],destination:"Facebook + Instagram",cadence:"one organic content post per India calendar day"};
}

async function getPublicYouTubeVideos(env,pageToken=""){
  const accessToken=await youtubeAccessToken(env);
  const channelData=await youtubeApi(accessToken,"channels",{part:"snippet,contentDetails",forHandle:"@mrsa_wealth_properties"});
  const channel=channelData.items?.[0];
  if(!channel) throw new Error("The connected Google account does not have an accessible YouTube channel.");
  const configuredChannel=String(env.YOUTUBE_CHANNEL_ID||"").trim();
  if(configuredChannel&&configuredChannel!==channel.id) throw new Error("The connected YouTube channel does not match the configured MrSa channel.");
  const uploadsPlaylist=channel.contentDetails?.relatedPlaylists?.uploads;
  if(!uploadsPlaylist) throw new Error("The MrSa YouTube uploads playlist could not be found.");
  // Scan the maximum first page so recent private/unlisted uploads do not
  // hide the newest public videos from the website.
  const playlistParams={part:"snippet,contentDetails",playlistId:uploadsPlaylist,maxResults:50};
  if(pageToken) playlistParams.pageToken=pageToken;
  const playlist=await youtubeApi(accessToken,"playlistItems",playlistParams);
  const ids=(playlist.items||[]).map(item=>item.contentDetails?.videoId||item.snippet?.resourceId?.videoId).filter(Boolean);
  if(!ids.length) return {channel:{id:channel.id,title:channel.snippet?.title||"MrSa Wealth Properties"},videos:[],nextPageToken:playlist.nextPageToken||null};
  const details=await youtubeApi(accessToken,"videos",{part:"snippet,status",id:ids.join(",")});
  const byId=new Map((details.items||[]).filter(item=>item.status?.privacyStatus==="public").map(item=>[item.id,item]));
  const videos=ids.map(id=>byId.get(id)).filter(Boolean).map(item=>({
    id:item.id,
    title:item.snippet?.title||"MrSa Properties video",
    description:item.snippet?.description||"",
    publishedAt:item.snippet?.publishedAt||null,
    thumbnailUrl:item.snippet?.thumbnails?.maxres?.url||item.snippet?.thumbnails?.standard?.url||item.snippet?.thumbnails?.high?.url||item.snippet?.thumbnails?.medium?.url||""
  })).filter(item=>item.thumbnailUrl)
    // Always present the most recently published public video first.
    .sort((a,b)=>Date.parse(b.publishedAt||0)-Date.parse(a.publishedAt||0));
  return {channel:{id:channel.id,title:channel.snippet?.title||"MrSa Wealth Properties"},videos,nextPageToken:playlist.nextPageToken||null};
}

async function handleApi(request,env){
  const url=new URL(request.url);
  const path=url.pathname;
  const {token,user}=await requireAdmin(request,env);
  if(request.method==="GET"&&path==="/api/social-automation/blog-history"){
    if(!env.SUPABASE_SERVICE_ROLE_KEY) throw new HttpError("Blog publishing history is unavailable because the Worker service role is not configured.",503);
    const [posts,articles]=await Promise.all([
      serviceRequest(env,"blog_social_posts?select=id,article_id,platform,article_url,status,attempt_count,next_attempt_at,last_attempt_at,last_error,permalink,created_at,published_at&order=created_at.desc&limit=1000"),
      serviceRequest(env,"blog_articles?select=id,title,slug,status,published_at&status=eq.published&order=published_at.desc&limit=2000")
    ]);
    const articleById=new Map((articles||[]).map(article=>[article.id,article]));
    return json({articles:articles||[],posts:(posts||[]).map(post=>({...post,article:articleById.get(post.article_id)||null}))});
  }
  if(request.method==="POST"&&path==="/api/social-automation/sync-published-guides"){
    if(!env.SUPABASE_SERVICE_ROLE_KEY) throw new HttpError("Blog publishing service role is not configured.",503);
    // Reconcile missing Facebook and Instagram queue rows. This endpoint never
    // publishes immediately; successful posts and historical archive rows are preserved.
    const sync=await enqueuePublishedBlogArticles(env);
    return json({success:true,scanned:sync.scanned,queued:sync.queued,queuedOnly:true,historyPreserved:true});
  }
  if(request.method==="POST"&&path==="/api/social-automation/run-now"){
    if(!env.SUPABASE_SERVICE_ROLE_KEY) throw new HttpError("Social automation service role is not configured.",503);
    // This admin action only reconciles missing drafts. It must never trigger
    // an immediate Meta publish or retry old failed queue records.
    const generated=await generateDailySocialDrafts(env);
    return json({success:true,generated,publishing:{processed:0,queuedOnly:true},rule:"queue approved properties only; scheduled Worker publishes due draft/approved records during the normal window",historyPreserved:true});
  }
  if(request.method==="GET"&&path==="/api/social-automation/property-history"){
    const [facebook,instagram,approvedListings]=await Promise.all([
      supabaseRequest(env,token,"facebook_posts?select=id,listing_id,fb_post_id,permalink,published_at,last_attempt_at,last_error,status,created_at,listing:listings(title,city,created_at,partners(name))&status=eq.published&order=published_at.desc&limit=1000"),
      supabaseRequest(env,token,"instagram_posts?select=id,listing_id,ig_media_id,permalink,published_at,last_attempt_at,last_error,status,created_at,listing:listings(title,city,created_at,partners(name))&status=eq.published&order=published_at.desc&limit=1000"),
      supabaseRequest(env,token,"listings?select=id,title,city,locality,status,property_type,created_at,partners(name),images:listing_images(url)&status=eq.approved&order=created_at.desc&limit=1000")
    ]);
    return json({facebook:facebook||[],instagram:instagram||[],approvedListings:approvedListings||[]});
  }

  if(request.method==="GET"&&path==="/api/facebook/leads"){
   const rows=await serviceRequest(env,"facebook_comment_leads?select=*&order=comment_published_at.desc&limit=500");
   const state=await serviceRequest(env,"facebook_comment_sync_state?select=last_sync_at,last_sync_status,last_sync_message&id=eq.1&limit=1");
   return json({leads:rows||[],sync:state?.[0]||null});
  }
  if(request.method==="POST"&&path==="/api/facebook/leads/sync")return json(await syncFacebookCommentLeads(env));
  if(request.method==="POST"&&path==="/api/facebook/leads/status"){
   const b=await request.json().catch(()=>null);
   if(!b?.comment_id||!["new","contacted","interested","not_interested"].includes(b.status))throw new HttpError("Invalid Facebook lead status.");
   await serviceRequest(env,"facebook_comment_leads?comment_id=eq."+encodeURIComponent(b.comment_id),{method:"PATCH",body:{lead_status:b.status}});
   return json({success:true});
  }
  if(request.method==="POST"&&path==="/api/facebook/leads/convert"){
   const b=await request.json().catch(()=>null),phone=String(b?.buyer_phone||"").replace(/[^0-9]/g,"");
   if(!b?.comment_id||phone.length<7||phone.length>15)throw new HttpError("Enter a valid customer mobile number before converting this lead.");
   const found=await serviceRequest(env,"facebook_comment_leads?select=*&comment_id=eq."+encodeURIComponent(b.comment_id)+"&limit=1"),lead=found?.[0];
   if(!lead)throw new HttpError("Facebook lead not found.",404);
   if(lead.crm_enquiry_id)return json({success:true,alreadyConverted:true,enquiryId:lead.crm_enquiry_id});
   const created=await serviceRequest(env,"enquiries",{method:"POST",prefer:"return=representation",body:{
    buyer_name:lead.author_name||"Facebook user",buyer_phone:phone,buyer_email:null,
    message:"Facebook comment: "+lead.comment_text+" | Facebook post: "+(lead.post_url||"")+" | Original comment: "+(lead.comment_url||""),
    source:"facebook",status:"new"
   }});
   const id=created?.[0]?.id;if(!id)throw new Error("CRM enquiry was not returned.");
   await serviceRequest(env,"facebook_comment_leads?comment_id=eq."+encodeURIComponent(b.comment_id),{method:"PATCH",body:{lead_status:"converted",crm_enquiry_id:id,converted_at:new Date().toISOString()}});
   return json({success:true,enquiryId:id});
  }

  if(request.method==="GET"&&path==="/api/instagram/leads"){
   const rows=await serviceRequest(env,"instagram_comment_leads?select=*&order=comment_published_at.desc&limit=500");
   const ownUsername=String(env.INSTAGRAM_USERNAME||"mrsa_wealth_properties").trim().replace(/^@/,"").toLowerCase();
   const leads=(rows||[]).map(row=>({...row,is_own_account:String(row.author_name||"").trim().replace(/^@/,"").toLowerCase()===ownUsername}));
   const customerLeads=leads.filter(row=>!row.is_own_account);
   const state=await serviceRequest(env,"instagram_comment_sync_state?select=last_sync_at,last_sync_status,last_sync_message&id=eq.1&limit=1");
   return json({leads,stats:{total_records:leads.length,potential_enquiries:customerLeads.length,excluded_own_account:leads.length-customerLeads.length},sync:state?.[0]||null});
  }
  if(request.method==="POST"&&path==="/api/instagram/leads/sync")return json(await syncInstagramCommentLeads(env));
  if(request.method==="POST"&&path==="/api/instagram/leads/status"){
   const b=await request.json().catch(()=>null);
   if(!b?.comment_id||!["new","contacted","interested","not_interested"].includes(b.status))throw new HttpError("Invalid Instagram lead status.");
   await serviceRequest(env,"instagram_comment_leads?comment_id=eq."+encodeURIComponent(b.comment_id),{method:"PATCH",body:{lead_status:b.status}});
   return json({success:true});
  }
  if(request.method==="POST"&&path==="/api/instagram/leads/convert"){
   const b=await request.json().catch(()=>null),phone=String(b?.buyer_phone||"").replace(/[^0-9]/g,"");
   if(!b?.comment_id||phone.length<7||phone.length>15)throw new HttpError("Enter a valid customer mobile number before converting this lead.");
   const found=await serviceRequest(env,"instagram_comment_leads?select=*&comment_id=eq."+encodeURIComponent(b.comment_id)+"&limit=1"),lead=found?.[0];
   if(!lead)throw new HttpError("Instagram lead not found.",404);
   if(lead.crm_enquiry_id)return json({success:true,alreadyConverted:true,enquiryId:lead.crm_enquiry_id});
   const created=await serviceRequest(env,"enquiries",{method:"POST",prefer:"return=representation",body:{
    buyer_name:lead.author_name||"Instagram user",buyer_phone:phone,buyer_email:null,
    message:"Instagram comment: "+lead.comment_text+" | Instagram post: "+(lead.media_url||"")+" | Original comment: "+(lead.comment_url||""),
    source:"instagram",status:"new"
   }});
   const id=created?.[0]?.id;if(!id)throw new Error("CRM enquiry was not returned.");
   const updated=await serviceRequest(env,"instagram_comment_leads?comment_id=eq."+encodeURIComponent(b.comment_id),{method:"PATCH",prefer:"return=representation",body:{lead_status:"converted",crm_enquiry_id:id,converted_at:new Date().toISOString()}});
   if(!updated?.length)throw new Error("CRM enquiry was created, but Instagram lead conversion status could not be saved. CRM enquiry ID: "+id);
   return json({success:true,enquiryId:id});
  }


  if(request.method==="GET"&&path==="/api/youtube/leads"){
   const rows=await serviceRequest(env,"youtube_comment_leads?select=*&order=comment_published_at.desc&limit=500");const state=await serviceRequest(env,"youtube_comment_sync_state?select=last_sync_at,last_sync_status,last_sync_message&id=eq.1&limit=1");return json({leads:rows||[],sync:state?.[0]||null});
  }
  if(request.method==="POST"&&path==="/api/youtube/leads/sync")return json(await syncYoutubeCommentLeads(env));
  if(request.method==="POST"&&path==="/api/youtube/leads/status"){const b=await request.json().catch(()=>null);if(!b?.comment_id||!["new","contacted","interested","not_interested"].includes(b.status))throw new HttpError("Invalid YouTube lead status.");await serviceRequest(env,"youtube_comment_leads?comment_id=eq."+encodeURIComponent(b.comment_id),{method:"PATCH",body:{lead_status:b.status}});return json({success:true});}
  if(request.method==="POST"&&path==="/api/youtube/leads/convert"){
   const b=await request.json().catch(()=>null),phone=String(b?.buyer_phone||"").replace(/\D/g,"");if(!b?.comment_id||phone.length<7||phone.length>15)throw new HttpError("Enter a valid customer mobile number before converting this lead.");
   const found=await serviceRequest(env,"youtube_comment_leads?select=*&comment_id=eq."+encodeURIComponent(b.comment_id)+"&limit=1"),lead=found?.[0];if(!lead)throw new HttpError("YouTube lead not found.",404);if(lead.crm_enquiry_id)return json({success:true,alreadyConverted:true,enquiryId:lead.crm_enquiry_id});
   const created=await serviceRequest(env,"enquiries",{method:"POST",prefer:"return=representation",body:{buyer_name:lead.author_name||"YouTube user",buyer_phone:phone,buyer_email:null,message:"YouTube comment: "+lead.comment_text+"\nVideo: "+lead.video_title+"\nComment: "+lead.video_url+"&lc="+encodeURIComponent(lead.comment_id),source:"youtube",status:"new"}});
   const id=created?.[0]?.id;if(!id)throw new Error("CRM enquiry was not returned.");await serviceRequest(env,"youtube_comment_leads?comment_id=eq."+encodeURIComponent(b.comment_id),{method:"PATCH",body:{lead_status:"converted",crm_enquiry_id:id,converted_at:new Date().toISOString()}});return json({success:true,enquiryId:id});
  }

  if(request.method==="POST"&&path==="/api/youtube/check-connection") return json(await checkYouTubeConnection(env));
  if(request.method==="POST"&&path==="/api/social-automation/check-connections"){
    return json(await checkSocialConnections(env));
  }
  if(request.method==="GET"&&path==="/api/social-automation/status"){
    return json({
      serviceRoleConfigured:Boolean(String(env.SUPABASE_SERVICE_ROLE_KEY||"").trim()),
      facebookConfigured:Boolean(String(env.FACEBOOK_PAGE_ID||"").trim()&&String(env.FACEBOOK_PAGE_ACCESS_TOKEN||"").trim()),
      instagramConfigured:Boolean(String(env.INSTAGRAM_ACCOUNT_ID||"").trim()&&String(env.INSTAGRAM_ACCESS_TOKEN||"").trim())
    });
  }
  if(request.method==="GET"&&path==="/api/instagram/listings"){
    const listings=await supabaseRequest(env,token,"listings?select=id,title,city,locality,property_type,price_per_sqft,description,images:listing_images(url)&status=eq.approved&order=created_at.desc&limit=100");
    return json({listings:listings||[]});
  }
  if(request.method==="GET"&&path==="/api/instagram/posts"){
    const posts=await supabaseRequest(env,token,"instagram_posts?select=id,listing_id,caption,image_url,status,ig_media_id,permalink,last_error,created_at,published_at,auto_generated,attempt_count,next_attempt_at,last_attempt_at,processing_started_at,approved_at,approved_by,listing:listings(title,city,status,partners(name))&order=created_at.desc&limit=1000");
    return json({posts:posts||[]});
  }
  if(request.method==="POST"&&path==="/api/instagram/posts"){
    const body=await request.json().catch(()=>null);
    if(!body?.listing_id||!String(body.caption||"").trim()||!body.image_url) throw new HttpError("Choose an approved property, photo and caption.");
    if(String(body.caption).length>2200) throw new HttpError("Instagram captions cannot exceed 2,200 characters.");
    const listingRows=await supabaseRequest(env,token,"listings?select=id,status&id=eq."+encodeURIComponent(body.listing_id)+"&limit=1");
    if(!listingRows?.length||listingRows[0].status!=="approved") throw new HttpError("Only currently approved property listings can be posted.",409);
    const imageRows=await supabaseRequest(env,token,"listing_images?select=id&listing_id=eq."+encodeURIComponent(body.listing_id)+"&url=eq."+encodeURIComponent(String(body.image_url))+"&limit=1");
    if(!imageRows?.length) throw new HttpError("Choose a photo attached to the selected property listing.",409);
    const created=await supabaseRequest(env,token,"instagram_posts",{method:"POST",prefer:"return=representation",body:{listing_id:body.listing_id,caption:String(body.caption).trim(),image_url:String(body.image_url),status:"draft",created_by:user.id}});
    return json({post:created?.[0]||null},201);
  }
  const approveMatch=path.match(/^\/api\/instagram\/posts\/([0-9a-f-]+)\/approve$/i);
  if(request.method==="POST"&&approveMatch){
    const updated=await supabaseRequest(env,token,"instagram_posts?id=eq."+encodeURIComponent(approveMatch[1])+"&status=in.(draft,failed)",{method:"PATCH",prefer:"return=representation",body:{status:"approved",approved_by:user.id,approved_at:new Date().toISOString(),next_attempt_at:new Date().toISOString(),attempt_count:0,last_error:null}});
    if(!updated?.length) throw new HttpError("Draft not found or it has already been reviewed.",409);
    return json({post:updated[0]});
  }
  const instagramRejectMatch=path.match(/^\/api\/instagram\/posts\/([0-9a-f-]+)\/reject$/i);
  if(request.method==="POST"&&instagramRejectMatch){
    const body=await request.json().catch(()=>({}));
    const reason=String(body?.reason||"").trim().slice(0,500);
    if(reason.length<3) throw new HttpError("Please enter a rejection reason (at least 3 characters).");
    const id=encodeURIComponent(instagramRejectMatch[1]);
    // requireAdmin() has already verified this caller is an administrator.
    // Use the service role for this protected admin action so table RLS policies
    // cannot silently block the rejection update.
    const rows=await serviceRequest(env,"instagram_posts?select=id,status&id=eq."+id+"&limit=1");
    const post=rows?.[0];
    if(!post) throw new HttpError("Instagram queue item not found.",404);
    if(["published","publishing"].includes(post.status)) throw new HttpError("Published or currently publishing posts cannot be rejected.",409);
    const updated=await serviceRequest(env,"instagram_posts?id=eq."+id+"&status=in.(draft,approved,failed,rejected)",{method:"PATCH",prefer:"return=representation",body:{status:"rejected",last_error:reason,next_attempt_at:new Date().toISOString(),processing_started_at:null}});
    if(!updated?.length) throw new HttpError("This Instagram item can no longer be rejected.",409);
    return json({post:updated[0]});
  }
  const instagramDeleteMatch=path.match(/^\/api\/instagram\/posts\/([0-9a-f-]+)\/delete$/i);
  if(request.method==="POST"&&instagramDeleteMatch){
    const id=encodeURIComponent(instagramDeleteMatch[1]);
    const rows=await supabaseRequest(env,token,"instagram_posts?select=id,status&id=eq."+id+"&limit=1");
    const post=rows?.[0];
    if(!post) throw new HttpError("Instagram queue item not found.",404);
    if(["published","publishing"].includes(post.status)) throw new HttpError("Published or currently publishing posts cannot be deleted. Keep the publishing history.",409);
    const deleted=await supabaseRequest(env,token,"instagram_posts?id=eq."+id+"&status=in.(draft,approved,failed,rejected)",{method:"DELETE",prefer:"return=representation"});
    if(!deleted?.length) throw new HttpError("This Instagram item could not be deleted.",409);
    return json({success:true});
  }
  const publishMatch=path.match(/^\/api\/instagram\/posts\/([0-9a-f-]+)\/publish$/i);
  if(request.method==="POST"&&publishMatch){
    const rows=await supabaseRequest(env,token,"instagram_posts?select=id,listing_id,caption,image_url,status,approved_at,approved_by&id=eq."+encodeURIComponent(publishMatch[1])+"&limit=1");
    const post=rows?.[0];
    if(!post) throw new HttpError("Instagram draft not found.",404);
    if(post.status!=="approved"||!post.approved_at||!post.approved_by) throw new HttpError("This post needs explicit administrator approval before publishing.",409);
    const listingRows=await supabaseRequest(env,token,"listings?select=id,status&id=eq."+encodeURIComponent(post.listing_id)+"&limit=1");
    if(!listingRows?.length||listingRows[0].status!=="approved") throw new HttpError("This property is no longer approved. Publishing has been blocked.",409);
    const claimed=await supabaseRequest(env,token,"instagram_posts?id=eq."+encodeURIComponent(post.id)+"&status=eq.approved&approved_at=not.is.null&approved_by=not.is.null",{method:"PATCH",prefer:"return=representation",body:{status:"publishing",last_error:null}});
    if(!claimed?.length) throw new HttpError("This post is already being processed or is no longer approved.",409);
    let metaAccepted=false;
    try{
      const result=await publishInstagram(env,post);
      metaAccepted=true;
      const saved=await supabaseRequest(env,token,"instagram_posts?id=eq."+encodeURIComponent(post.id),{method:"PATCH",prefer:"return=representation",body:{status:"published",ig_container_id:result.containerId,ig_media_id:result.mediaId,permalink:result.permalink,published_at:new Date().toISOString(),last_error:null}});
      return json({success:true,post:saved?.[0]||null,permalink:result.permalink});
    }catch(error){
      const message=String(error?.message||"Instagram publishing failed.").slice(0,1000);
      await supabaseRequest(env,token,"instagram_posts?id=eq."+encodeURIComponent(post.id),{method:"PATCH",body:{status:(error?.uncertain||metaAccepted)?"review_required":"failed",last_error:message,next_attempt_at:new Date().toISOString(),processing_started_at:null}}).catch(()=>{});
      throw new HttpError(message,502);
    }
  }

  if(request.method==="GET"&&path==="/api/facebook/config"){
    return json({facebookPageIdConfigured:Boolean(String(env.FACEBOOK_PAGE_ID||"").trim()),facebookPageAccessTokenConfigured:Boolean(String(env.FACEBOOK_PAGE_ACCESS_TOKEN||"").trim())});
  }
  if(request.method==="GET"&&path==="/api/facebook/listings"){
    const listings=await supabaseRequest(env,token,"listings?select=id,title,city,locality,property_type,price_per_sqft,description,images:listing_images(url)&status=eq.approved&order=created_at.desc&limit=100");
    return json({listings:listings||[]});
  }
  if(request.method==="GET"&&path==="/api/facebook/posts"){
    const posts=await supabaseRequest(env,token,"facebook_posts?select=id,listing_id,caption,image_url,status,fb_media_id,fb_post_id,permalink,last_error,created_at,published_at,auto_generated,attempt_count,next_attempt_at,last_attempt_at,processing_started_at,approved_at,approved_by,listing:listings(title,city,status,partners(name))&order=created_at.desc&limit=1000");
    return json({posts:posts||[]});
  }
  if(request.method==="POST"&&path==="/api/facebook/posts"){
    const body=await request.json().catch(()=>null);
    if(!body?.listing_id||!String(body.caption||"").trim()||!body.image_url) throw new HttpError("Choose an approved property, photo and caption.");
    if(String(body.caption).length>5000) throw new HttpError("Facebook post text cannot exceed 5,000 characters.");
    const listingRows=await supabaseRequest(env,token,"listings?select=id,status&id=eq."+encodeURIComponent(body.listing_id)+"&limit=1");
    if(!listingRows?.length||listingRows[0].status!=="approved") throw new HttpError("Only currently approved property listings can be posted.",409);
    const imageRows=await supabaseRequest(env,token,"listing_images?select=id&listing_id=eq."+encodeURIComponent(body.listing_id)+"&url=eq."+encodeURIComponent(String(body.image_url))+"&limit=1");
    if(!imageRows?.length) throw new HttpError("Choose a photo attached to the selected property listing.",409);
    const created=await supabaseRequest(env,token,"facebook_posts",{method:"POST",prefer:"return=representation",body:{listing_id:body.listing_id,caption:String(body.caption).trim(),image_url:String(body.image_url),status:"draft",created_by:user.id}});
    return json({post:created?.[0]||null},201);
  }
  const fbApproveMatch=path.match(/^\/api\/facebook\/posts\/([0-9a-f-]+)\/approve$/i);
  if(request.method==="POST"&&fbApproveMatch){
    const updated=await supabaseRequest(env,token,"facebook_posts?id=eq."+encodeURIComponent(fbApproveMatch[1])+"&status=in.(draft,failed)",{method:"PATCH",prefer:"return=representation",body:{status:"approved",approved_by:user.id,approved_at:new Date().toISOString(),next_attempt_at:new Date().toISOString(),attempt_count:0,last_error:null}});
    if(!updated?.length) throw new HttpError("Draft not found or it has already been reviewed.",409);
    return json({post:updated[0]});
  }
  const fbRejectMatch=path.match(/^\/api\/facebook\/posts\/([0-9a-f-]+)\/reject$/i);
  if(request.method==="POST"&&fbRejectMatch){
    const body=await request.json().catch(()=>({}));
    const reason=String(body?.reason||"").trim().slice(0,500);
    if(reason.length<3) throw new HttpError("Please enter a rejection reason (at least 3 characters).");
    const id=encodeURIComponent(fbRejectMatch[1]);
    // requireAdmin() has already verified this caller is an administrator.
    // Use the service role for this protected admin action so table RLS policies
    // cannot silently block the rejection update.
    const rows=await serviceRequest(env,"facebook_posts?select=id,status&id=eq."+id+"&limit=1");
    const post=rows?.[0];
    if(!post) throw new HttpError("Facebook queue item not found.",404);
    if(["published","publishing"].includes(post.status)) throw new HttpError("Published or currently publishing posts cannot be rejected.",409);
    const updated=await serviceRequest(env,"facebook_posts?id=eq."+id+"&status=in.(draft,approved,failed,rejected)",{method:"PATCH",prefer:"return=representation",body:{status:"rejected",last_error:reason,next_attempt_at:new Date().toISOString(),processing_started_at:null}});
    if(!updated?.length) throw new HttpError("This Facebook item can no longer be rejected.",409);
    return json({post:updated[0]});
  }
  const fbDeleteMatch=path.match(/^\/api\/facebook\/posts\/([0-9a-f-]+)\/delete$/i);
  if(request.method==="POST"&&fbDeleteMatch){
    const id=encodeURIComponent(fbDeleteMatch[1]);
    const rows=await supabaseRequest(env,token,"facebook_posts?select=id,status&id=eq."+id+"&limit=1");
    const post=rows?.[0];
    if(!post) throw new HttpError("Facebook queue item not found.",404);
    if(["published","publishing"].includes(post.status)) throw new HttpError("Published or currently publishing posts cannot be deleted. Keep the publishing history.",409);
    const deleted=await supabaseRequest(env,token,"facebook_posts?id=eq."+id+"&status=in.(draft,approved,failed,rejected)",{method:"DELETE",prefer:"return=representation"});
    if(!deleted?.length) throw new HttpError("This Facebook item could not be deleted.",409);
    return json({success:true});
  }
  const fbPublishMatch=path.match(/^\/api\/facebook\/posts\/([0-9a-f-]+)\/publish$/i);
  if(request.method==="POST"&&fbPublishMatch){
    const rows=await supabaseRequest(env,token,"facebook_posts?select=id,listing_id,caption,image_url,status,approved_at,approved_by&id=eq."+encodeURIComponent(fbPublishMatch[1])+"&limit=1");
    const post=rows?.[0];
    if(!post) throw new HttpError("Facebook draft not found.",404);
    if(post.status!=="approved"||!post.approved_at||!post.approved_by) throw new HttpError("This post needs explicit administrator approval before publishing.",409);
    const listingRows=await supabaseRequest(env,token,"listings?select=id,status&id=eq."+encodeURIComponent(post.listing_id)+"&limit=1");
    if(!listingRows?.length||listingRows[0].status!=="approved") throw new HttpError("This property is no longer approved. Publishing has been blocked.",409);
    const claimed=await supabaseRequest(env,token,"facebook_posts?id=eq."+encodeURIComponent(post.id)+"&status=eq.approved&approved_at=not.is.null&approved_by=not.is.null",{method:"PATCH",prefer:"return=representation",body:{status:"publishing",last_error:null}});
    if(!claimed?.length) throw new HttpError("This post is already being processed or is no longer approved.",409);
    let metaAccepted=false;
    try{
      const result=await publishFacebook(env,post);
      metaAccepted=true;
      const saved=await supabaseRequest(env,token,"facebook_posts?id=eq."+encodeURIComponent(post.id),{method:"PATCH",prefer:"return=representation",body:{status:"published",fb_media_id:result.mediaId,fb_post_id:result.postId,permalink:result.permalink,published_at:new Date().toISOString(),last_error:null}});
      return json({success:true,post:saved?.[0]||null,permalink:result.permalink});
    }catch(error){
      const message=String(error?.message||"Facebook publishing failed.").slice(0,1000);
      await supabaseRequest(env,token,"facebook_posts?id=eq."+encodeURIComponent(post.id),{method:"PATCH",body:{status:(error?.uncertain||metaAccepted)?"review_required":"failed",last_error:message,next_attempt_at:new Date().toISOString(),processing_started_at:null}}).catch(()=>{});
      throw new HttpError(message,502);
    }
  }

  throw new HttpError("Social publishing API route not found.",404);
}
async function generateDailySocialDrafts(env){
  return serviceRequest(env,"rpc/generate_daily_social_drafts",{method:"POST",body:{}});
}


const SITE_ORIGIN = "https://mrsa.mrsaproperties.workers.dev";
const STATIC_SITEMAP_PATHS = [
  "/", "/properties", "/videos", "/loan-assistance", "/careers", "/blog", "/disclaimer",
  "/privacy-policy", "/terms-and-conditions", "/pricing-policy",
  "/refund-policy", "/contact", "/buyer-safety", "/locality-prices",
  "/channel-partners", "/agent-network"
];
const LOCALITY_LANDING_PAGES = {
  vellore:"Vellore",katpadi:"Katpadi",gudiyatham:"Gudiyatham",ranipet:"Ranipet",
  arcot:"Arcot",anaicut:"Anaicut",walajah:"Walajah",sholinghur:"Sholinghur",
  ambur:"Ambur",vaniyambadi:"Vaniyambadi",arni:"Arni",chennai:"Chennai"
};
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[char]));
const plainText = value => String(value ?? "").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
const blogWordCount = value => plainText(value).split(/\s+/).filter(Boolean).length;
const isIndexableBlogArticle = article => Boolean(article?.slug && plainText(article.title).length >= 15 && blogWordCount(article.content) >= 180 && plainText(article.excerpt).length >= 50 && plainText(article.seo_description||article.excerpt).length >= 100);
function xmlResponse(body){
  return new Response(body,{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=900"}});
}
async function publicSupabase(env,path){
  if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY) throw new Error("Public Supabase configuration is unavailable.");
  const response=await fetch(env.SUPABASE_URL.replace(/\/$/,"")+"/rest/v1/"+path,{
    headers:{"apikey":env.SUPABASE_ANON_KEY,"Authorization":"Bearer "+env.SUPABASE_ANON_KEY,"Accept":"application/json"}
  });
  if(!response.ok) throw new Error("Public property lookup failed ("+response.status+").");
  return response.json();
}
async function buildDynamicSitemap(env,request){
  // Keep the sitemap within Google's 50,000-URL protocol limit, including
  // static pages, locality pages, approved properties and published guides.
  const MAX_URLS=50000;
  const PROPERTY_LIMIT=48972; // reserves room for 16 static + 12 locality + 1,000 guides
  const rows=[];
  for(let offset=0;offset<PROPERTY_LIMIT;offset+=1000){
    const limit=Math.min(1000,PROPERTY_LIMIT-offset);
    const batch=await publicSupabase(env,"listings?select=id,updated_at,city,locality&status=eq.approved&order=updated_at.desc,id.asc&limit="+limit+"&offset="+offset);
    if(!batch?.length) break;
    rows.push(...batch);
    if(batch.length<limit) break;
  }
  const urls=STATIC_SITEMAP_PATHS.map(path=>({loc:SITE_ORIGIN+path,priority:path==="/"? "1.0":path==="/properties"?"0.9":path==="/blog"?"0.7":"0.4"}));
  const normalizeLocation=value=>plainText(value).normalize("NFKC").toLocaleLowerCase("en-IN").replace(/[^a-z0-9]+/g," ").trim();
  const isLocationMatch=(value,name)=>{
    const text=normalizeLocation(value);
    const target=normalizeLocation(name);
    return !!text&&!!target&&(text===target||text.startsWith(target+" ")||text.endsWith(" "+target)||text.includes(" "+target+" "));
  };
  const validLastmod=value=>{
    if(!value)return null;
    const date=new Date(value);
    return Number.isFinite(date.getTime())?date.toISOString().slice(0,10):null;
  };
  for(const row of rows){
    if(!row.id) continue;
    urls.push({loc:SITE_ORIGIN+"/property/"+encodeURIComponent(row.id),lastmod:validLastmod(row.updated_at),priority:"0.8"});
  }
  // Include only locality pages with approved inventory, and use the newest
  // matching listing update as their lastmod instead of guessing a date.
  for(const [slug,name] of Object.entries(LOCALITY_LANDING_PAGES)){
    const matching=rows.filter(row=>isLocationMatch(row.city,name)||isLocationMatch(row.locality,name));
    if(matching.length){
      const dates=matching.map(row=>validLastmod(row.updated_at)).filter(Boolean).sort().reverse();
      urls.push({loc:SITE_ORIGIN+"/properties-in/"+slug,lastmod:dates[0]||null,priority:"0.7"});
    }
  }
  // Include published guides only. Paginate to avoid silently omitting guides
  // if the public article count grows beyond Supabase's default row limit.
  const articles=[];
  const remaining=Math.max(0,MAX_URLS-urls.length);
  for(let offset=0;offset<remaining;offset+=1000){
    const limit=Math.min(1000,remaining-offset);
    const batch=await publicSupabase(env,"blog_articles?select=slug,title,excerpt,content,seo_description,published_at,updated_at&status=eq.published&order=published_at.desc,slug.asc&limit="+limit+"&offset="+offset).catch(error=>{
      console.warn("Published blog sitemap lookup unavailable:",error?.message||error);
      return [];
    });
    if(!batch?.length) break;
    articles.push(...batch);
    if(batch.length<limit) break;
  }
  for(const article of articles){
    // Keep incomplete or very thin guides discoverable to visitors, but out of the
    // indexable sitemap until they meet the same quality threshold as publication.
    if(!isIndexableBlogArticle(article)) continue;
    urls.push({loc:SITE_ORIGIN+"/blog/"+encodeURIComponent(article.slug),lastmod:validLastmod(article.updated_at||article.published_at),priority:"0.7"});
  }
  // Deduplicate by canonical URL and enforce the protocol cap defensively.
  const uniqueUrls=[...new Map(urls.map(item=>[item.loc,item])).values()].slice(0,MAX_URLS);
  const body='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    uniqueUrls.map(item=>"  <url><loc>"+escapeHtml(item.loc)+"</loc>"+(item.lastmod?"<lastmod>"+escapeHtml(item.lastmod)+"</lastmod>":"")+"<priority>"+item.priority+"</priority></url>").join("\n")+
    "\n</urlset>";
  return xmlResponse(body);
}
function safeJsonLd(value){
  // Emit non-ASCII characters as JSON Unicode escapes. This keeps JSON-LD
  // valid even when listing text contains Tamil, emoji, or unusual symbols.
  return JSON.stringify(value).replace(/[<>&\u007F-\uFFFF]/g,char=>"\\u"+char.charCodeAt(0).toString(16).padStart(4,"0"));
}
function replaceMeta(html,key,content){
  const escaped=escapeHtml(content);
  // Open Graph uses property=; standard and Twitter metadata use name=.
  const attribute=key.startsWith("og:")?"property":"name";
  const escapedKey=key.replace(/[.*+?^$()|[\]\\]/g,"\\$&");
  const pattern=new RegExp("<meta\\b(?=[^>]*\\b"+attribute+"\\s*=\\s*(['\"])"+escapedKey+"\\1)[^>]*>","i");
  const tag='<meta '+attribute+'="'+key+'" content="'+escaped+'">';
  return pattern.test(html)?html.replace(pattern,tag):html.replace("</head>","  "+tag+"\n</head>");
}
function seoUnavailableResponse(contentType){
  return new Response(contentType+" details are temporarily unavailable. Please try again shortly.",{
    status:503,
    headers:{
      "Content-Type":"text/plain; charset=utf-8",
      "Cache-Control":"no-store",
      "Retry-After":"300",
      "X-Robots-Tag":"noindex, nofollow"
    }
  });
}
async function renderVideosSeo(assetsResponse){
  const canonical=SITE_ORIGIN+"/videos";
  const title="Property Videos | MrSa Properties";
  const description="Watch property walkthroughs, plot updates and real-estate videos from MrSa Properties, Your Local Property Guide, across Vellore and nearby towns.";
  const data={"@context":"https://schema.org","@type":"CollectionPage","@id":canonical+"#webpage","url":canonical,"name":title,"description":description,"inLanguage":"en-IN","publisher":{"@id":SITE_ORIGIN+"/#organization"}};
  let html=await assetsResponse.text();
  html=html.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(title)+"</title>");
  html=replaceMeta(html,"description",description);
  html=replaceMeta(html,"robots","index,follow");
  html=replaceMeta(html,"og:site_name","MrSa Properties");
  html=replaceMeta(html,"og:url",canonical);
  html=replaceMeta(html,"og:title",title);
  html=replaceMeta(html,"og:description",description);
  html=replaceMeta(html,"og:type","website");
  html=replaceMeta(html,"twitter:card","summary_large_image");
  html=replaceMeta(html,"twitter:title",title);
  html=replaceMeta(html,"twitter:description",description);
  const pattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
  const tag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
  html=pattern.test(html)?html.replace(pattern,tag):html.replace("</head>",tag+"\n</head>");
  html=html.replace("</head>",'<script id="mrsa-videos-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n</head>');
  return new Response(html,{status:200,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=60, s-maxage=300","X-Robots-Tag":"index, follow","X-MrSa-SEO":"videos-metadata"}});
}

const STATIC_PAGE_SEO = {
  "/loan-assistance": {
    title: "Property Loan Assistance in Vellore | MrSa Properties",
    description: "Explore property loan assistance and share your home or land finance requirement with MrSa Properties. Loan eligibility, terms and approval are decided by the lender."
  },
  "/careers": {
    title: "Careers in Real Estate in Vellore | MrSa Properties",
    description: "Explore career opportunities with MrSa Properties in property consulting, digital marketing, operations and customer support across the Vellore region."
  },
  "/disclaimer": {
    title: "Website Disclaimer | MrSa Properties",
    description: "Read the MrSa Properties website disclaimer covering property listing information, independent verification, third-party details and the limits of general property guidance."
  },
  "/privacy-policy": {
    title: "Privacy Policy | MrSa Properties",
    description: "Read how MrSa Properties handles website visitor information, property enquiries, account details and personal data when you use our property platform."
  },
  "/terms-and-conditions": {
    title: "Terms and Conditions | MrSa Properties",
    description: "Review the terms and conditions for browsing property listings, creating an account, submitting enquiries and using the MrSa Properties website."
  },
  "/pricing-policy": {
    title: "Pricing Policy | MrSa Properties",
    description: "Understand the MrSa Properties pricing policy and how property prices, listing details and any applicable third-party charges should be confirmed."
  },
  "/refund-policy": {
    title: "Refund Policy | MrSa Properties",
    description: "Read the MrSa Properties refund policy and the applicable terms for any eligible services or payments made through the platform."
  },
  "/about": {
    title: "About MrSa Properties | Your Local Property Guide in Vellore",
    description: "Learn about MrSa Properties, Your Local Property Guide for buying and selling plots, land and properties across Vellore and nearby towns."
  },
  "/contact-us": {
    title: "Contact MrSa Properties | Property Guidance in Vellore",
    description: "Contact MrSa Properties for help exploring plots, land and properties across Vellore and nearby towns. Share your location, property type and budget to make an enquiry."
  },
  "/contact": {
    title: "Contact MrSa Properties | Vellore Property Guidance",
    description: "Contact MrSa Properties for help exploring plots, land and homes across Vellore and nearby towns. Share your location, property type and budget to make an enquiry."
  },
  "/buyer-safety": {
    title: "Property Buyer Safety Checklist | MrSa Properties",
    description: "Use the MrSa Properties buyer safety checklist to understand title, Patta, Chitta, EC, survey, FMB, approvals and access checks before purchasing land or property."
  },
  "/locality-prices": {
    title: "Property Dashboard | Locality & City Listings | MrSa Properties",
    description: "Explore the MrSa Properties dashboard for approved property listings, locality and city information, and available plot prices across Vellore and nearby towns."
  },
  "/channel-partners": {
    title: "Real Estate Channel Partner Network | MrSa Properties",
    description: "Learn about the MrSa Properties channel partner network for builders, developers, landowners and property professionals working across Vellore and nearby towns."
  },
  "/agent-network": {
    title: "Become a MrSa Property Advisor | Vellore",
    description: "Join the MrSa Property Advisor network to connect local buyers and sellers, share approved property opportunities and support property enquiries across the Vellore region."
  }
};

function renderStaticPageSeo(assetsResponse,path){
  const page=STATIC_PAGE_SEO[path];
  if(!page) return assetsResponse;
  const canonical=SITE_ORIGIN+path;
  const data={
    "@context":"https://schema.org",
    "@type":"WebPage",
    "@id":canonical+"#webpage",
    "url":canonical,
    "name":page.title,
    "description":page.description,
    "inLanguage":"en-IN",
    "publisher":{"@id":SITE_ORIGIN+"/#organization"}
  };
  const breadcrumbs={
    "@context":"https://schema.org",
    "@type":"BreadcrumbList",
    "itemListElement":[
      {"@type":"ListItem","position":1,"name":"Home","item":SITE_ORIGIN+"/"},
      {"@type":"ListItem","position":2,"name":page.title,"item":canonical}
    ]
  };
  return assetsResponse.text().then(source=>{
    let html=source.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(page.title)+"</title>");
    html=replaceMeta(html,"description",page.description);
    html=replaceMeta(html,"robots","index,follow");
    html=replaceMeta(html,"og:site_name","MrSa Properties");
    html=replaceMeta(html,"og:url",canonical);
    html=replaceMeta(html,"og:title",page.title);
    html=replaceMeta(html,"og:description",page.description);
    html=replaceMeta(html,"og:type","website");
    html=replaceMeta(html,"twitter:card","summary_large_image");
    html=replaceMeta(html,"twitter:title",page.title);
    html=replaceMeta(html,"twitter:description",page.description);
    const canonicalPattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
    const canonicalTag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
    html=canonicalPattern.test(html)?html.replace(canonicalPattern,canonicalTag):html.replace("</head>",canonicalTag+"\n</head>");
    html=html.replace("</head>",'<script id="mrsa-static-page-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n<script type="application/ld+json">'+safeJsonLd(breadcrumbs)+'</script>\n</head>');
    return new Response(html,{status:200,headers:{
      "Content-Type":"text/html; charset=utf-8",
      "Cache-Control":"public, max-age=60, s-maxage=300",
      "X-Robots-Tag":"index, follow",
      "X-MrSa-SEO":"static-page-metadata"
    }});
  });
}

async function renderPropertySeo(request,env,assetsResponse,id){
  let rows;
  try{
    rows=await publicSupabase(env,"listings?select=id,title,property_type,city,locality,price_per_sqft,area_sqft,description,updated_at&id=eq."+encodeURIComponent(id)+"&status=eq.approved&limit=1");
  }catch(error){
    console.error("Property SEO lookup failed:",error?.message||error);
    return seoUnavailableResponse("Property");
  }
  const property=rows?.[0];
  if(!property) return new Response("Property not found",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex, nofollow"}});
  const title=plainText(property.title)||"Property";
  const typeLabel=plainText(property.property_type)||"Property";
  const place=[...new Map([property.locality,property.city]
    .filter(Boolean)
    .map(value=>[plainText(value).toLocaleLowerCase("en-IN"),plainText(value)])
    .filter(([key])=>key)).values()].join(", ");
  const pageTitle=title+" – "+typeLabel+" for Sale"+(place?" in "+place:"")+" | MrSa Properties";
  const details=plainText(property.description);
  const seoFacts=[];
  if(Number(property.area_sqft)>0) seoFacts.push("Area: "+Number(property.area_sqft).toLocaleString("en-IN")+" sq ft");
  if(Number(property.price_per_sqft)>0) seoFacts.push("Rate: ₹"+Number(property.price_per_sqft).toLocaleString("en-IN")+" per sq ft");
  const descriptionParts=[
    title+" – "+typeLabel+" for sale"+(place?" in "+place:""),
    ...seoFacts,
    details,
    "Explore photos and verified listing details with MrSa Properties, Your Local Property Guide."
  ].filter(Boolean);
  const description=descriptionParts.join(". ").replace(/\s+/g," ").trim();
  // Keep the search snippet concise and truncate by Unicode code point so
  // Tamil text, emoji and other supplementary characters are never split.
  const safeDescription=Array.from(description).slice(0,180).join("").replace(/[\s.,;:–-]+$/,"").trim();
  let image=null;
  try{
    const images=await publicSupabase(env,"listing_images?select=url&listing_id=eq."+encodeURIComponent(id)+"&order=position.asc&limit=1");
    const candidate=images?.[0]?.url;
    if(candidate){
      try{
        const parsedImage=new URL(candidate);
        if(parsedImage.protocol==="https:") image=parsedImage.toString();
      }catch{}
    }
  }catch(error){
    console.warn("Property SEO image lookup unavailable:",error?.message||error);
  }
  const canonical=SITE_ORIGIN+"/property/"+encodeURIComponent(id);
  const address={
    "@type":"PostalAddress",
    "addressLocality":property.locality||property.city||undefined,
    "addressRegion":"Tamil Nadu",
    "addressCountry":"IN"
  };
  const entityType=property.property_type==="Plot"?"Place":
    property.property_type==="Apartment"?"Apartment":
    ["Independent House","Villa"].includes(property.property_type)?"House":"Place";
  const mainEntity={
    "@type":entityType,
    "@id":canonical+"#property",
    "name":title,
    "description":details||undefined,
    "address":address
  };
  if(image) mainEntity.image=[image];
  const propertyDetails=[];
  if(Number(property.area_sqft)>0){
    propertyDetails.push({
      "@type":"PropertyValue",
      "name":"Property area",
      "value":Number(property.area_sqft),
      "unitText":"square feet"
    });
  }
  if(Number(property.price_per_sqft)>0){
    propertyDetails.push({
      "@type":"PropertyValue",
      "name":"Price per square foot",
      "value":Number(property.price_per_sqft),
      "unitText":"INR per square foot"
    });
  }
  if(propertyDetails.length) mainEntity.additionalProperty=propertyDetails;
  const data={
    "@context":"https://schema.org",
    "@type":"WebPage",
    "@id":canonical+"#webpage",
    "name":pageTitle,
    "description":safeDescription,
    "url":canonical,
    "inLanguage":"en-IN",
    "dateModified":property.updated_at||undefined,
    "mainEntity":mainEntity,
    "publisher":{"@id":SITE_ORIGIN+"/#organization"}
  };
  const breadcrumbs={
    "@context":"https://schema.org",
    "@type":"BreadcrumbList",
    "itemListElement":[
      {"@type":"ListItem","position":1,"name":"Home","item":SITE_ORIGIN+"/"},
      {"@type":"ListItem","position":2,"name":"Properties","item":SITE_ORIGIN+"/properties"},
      {"@type":"ListItem","position":3,"name":title,"item":canonical}
    ]
  };
  let html=await assetsResponse.text();
  html=html.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(pageTitle)+"</title>");
  html=replaceMeta(html,"description",safeDescription);
  html=replaceMeta(html,"robots","index,follow");
  html=replaceMeta(html,"og:site_name","MrSa Properties");
  html=replaceMeta(html,"og:url",canonical);
  html=replaceMeta(html,"og:title",pageTitle);
  html=replaceMeta(html,"og:description",safeDescription);
  html=replaceMeta(html,"og:type","website");
  html=replaceMeta(html,"twitter:card","summary_large_image");
  html=replaceMeta(html,"twitter:title",pageTitle);
  html=replaceMeta(html,"twitter:description",safeDescription);
  if(image){
    const imagePath=new URL(image).pathname.toLowerCase();
    const imageType=imagePath.endsWith(".png")?"image/png":
      imagePath.endsWith(".webp")?"image/webp":
      imagePath.endsWith(".gif")?"image/gif":"image/jpeg";
    html=replaceMeta(html,"og:image",image);
    html=replaceMeta(html,"og:image:secure_url",image);
    html=replaceMeta(html,"og:image:type",imageType);
    html=replaceMeta(html,"og:image:alt",title+" – "+typeLabel+" in "+place);
    html=replaceMeta(html,"twitter:image",image);
    html=replaceMeta(html,"twitter:image:alt",title+" – "+typeLabel+" in "+place);
  }
  const canonicalPattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
  const canonicalTag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
  html=canonicalPattern.test(html)?html.replace(canonicalPattern,canonicalTag):html.replace("</head>",canonicalTag+"\n</head>");
  // Keep the site's Organization and WebSite structured data on property pages.
  // Add the property-specific WebPage graph as a separate JSON-LD block.
  html=html.replace("</head>",'<script id="mrsa-property-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n<script id="mrsa-property-breadcrumb-jsonld" type="application/ld+json">'+safeJsonLd(breadcrumbs)+'</script>\n</head>');
  return new Response(html,{status:200,headers:{
    "Content-Type":"text/html; charset=utf-8",
    "Cache-Control":"public, max-age=60, s-maxage=300",
    "X-Robots-Tag":"index, follow",
    "X-MrSa-SEO":"property-metadata"
  }});
}


async function renderLocalitySeo(request,env,assetsResponse,slug){
  const location=LOCALITY_LANDING_PAGES[slug];
  if(!location) return new Response("Location not found",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex, nofollow"}});
  let rows;
  try{
    const filter="(city.ilike.*"+location+"*,locality.ilike.*"+location+"*)";
    rows=await publicSupabase(env,"listings?select=id,title,city,locality,property_type&status=eq.approved&or="+encodeURIComponent(filter)+"&limit=1000");
  }catch(error){
    console.error("Locality SEO lookup failed:",error?.message||error);
    return seoUnavailableResponse("Property listings");
  }
  if(!rows?.length) return new Response("No current approved listings for this location",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex, nofollow"}});
  const canonical=SITE_ORIGIN+"/properties-in/"+slug;
  const types=[...new Set((rows||[]).map(row=>plainText(row.property_type)).filter(Boolean))];
  const hasPlots=types.some(type=>type.toLowerCase().includes("plot"));
  const title=(hasPlots?"Plots for Sale in ":"Properties for Sale in ")+location+" | MrSa Properties";
  const typeText=types.length?types.join(", ").toLowerCase():"property";
  const description="Explore current "+typeText+" listings in "+location+", Tamil Nadu. Compare property locations, photos and asking details, then contact MrSa Properties to confirm availability and arrange a site visit.";
  const itemList=(rows||[]).filter(row=>row.id&&plainText(row.title)).slice(0,24).map((row,index)=>({
    "@type":"ListItem","position":index+1,"name":plainText(row.title),
    "item":SITE_ORIGIN+"/property/"+encodeURIComponent(row.id)
  }));
  const data={
    "@context":"https://schema.org","@type":"CollectionPage","@id":canonical+"#webpage",
    "url":canonical,"name":title,"description":description,"inLanguage":"en-IN",
    "about":{"@type":"Place","name":location,"address":{"@type":"PostalAddress","addressLocality":location,"addressRegion":"Tamil Nadu","addressCountry":"IN"}},
    "mainEntity":{"@type":"ItemList","name":"Available property listings in "+location,"numberOfItems":rows.length,"itemListElement":itemList},
    "publisher":{"@id":SITE_ORIGIN+"/#organization"}
  };
  // These questions and answers are also rendered visibly on the locality page.
  // Keep the structured data synchronized with the on-page FAQ content.
  const faqData={
    "@context":"https://schema.org","@type":"FAQPage",
    "mainEntity":[
      {"@type":"Question","name":"How can I find plots for sale in "+location+"?","acceptedAnswer":{"@type":"Answer","text":"Browse the current admin-reviewed listings on this page, compare the available details and contact the listed owner or representative to ask questions or arrange a site visit."}},
      {"@type":"Question","name":"Are properties listed on MrSa Properties legally verified?","acceptedAnswer":{"@type":"Answer","text":"Listings are reviewed before publication, but this is not a legal certification of ownership, title, approvals or encumbrances. Independently verify all records with the relevant authorities and a qualified property lawyer."}},
      {"@type":"Question","name":"Which documents should I check before buying land?","acceptedAnswer":{"@type":"Answer","text":"Ask for and independently verify the title chain, Patta, Chitta, Encumbrance Certificate, survey records, FMB sketch, applicable layout or building approvals and legal access. Requirements vary by property."}},
      {"@type":"Question","name":"Can I request a site visit?","acceptedAnswer":{"@type":"Answer","text":"Yes. Open a property listing and use its enquiry option to contact the owner or listed representative and discuss a suitable visit."}}
    ]
  };
  const breadcrumbs={
    "@context":"https://schema.org","@type":"BreadcrumbList",
    "itemListElement":[
      {"@type":"ListItem","position":1,"name":"Home","item":SITE_ORIGIN+"/"},
      {"@type":"ListItem","position":2,"name":"Properties","item":SITE_ORIGIN+"/properties"},
      {"@type":"ListItem","position":3,"name":"Properties in "+location,"item":canonical}
    ]
  };
  let html=await assetsResponse.text();
  html=html.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(title)+"</title>");
  html=replaceMeta(html,"description",description);
  html=replaceMeta(html,"robots","index,follow");
  html=replaceMeta(html,"og:site_name","MrSa Properties");
  html=replaceMeta(html,"og:url",canonical);
  html=replaceMeta(html,"og:title",title);
  html=replaceMeta(html,"og:description",description);
  html=replaceMeta(html,"og:type","website");
  html=replaceMeta(html,"twitter:card","summary_large_image");
  html=replaceMeta(html,"twitter:title",title);
  html=replaceMeta(html,"twitter:description",description);
  const canonicalPattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
  const canonicalTag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
  html=canonicalPattern.test(html)?html.replace(canonicalPattern,canonicalTag):html.replace("</head>",canonicalTag+"\n</head>");
  html=html.replace("</head>",'<script id="mrsa-locality-collection-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n<script id="mrsa-locality-breadcrumb-jsonld" type="application/ld+json">'+safeJsonLd(breadcrumbs)+'</script>\n<script id="mrsa-locality-faq-jsonld" type="application/ld+json">'+safeJsonLd(faqData)+'</script>\n</head>');
  return new Response(html,{status:200,headers:{
    "Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=60, s-maxage=300",
    "X-Robots-Tag":"index, follow","X-MrSa-SEO":"locality-metadata"
  }});
}

async function renderBlogIndexSeo(env,assetsResponse){
  const canonical=SITE_ORIGIN+"/blog";
  const title="Property Guides in Vellore | Tamil Nadu Real Estate Articles | MrSa Properties";
  const description="Read practical Tamil and English property guides for Vellore and Tamil Nadu. Learn about plot buying, Patta, Chitta, EC, approvals, home loans and selling property.";
  const articles=[];
  try{
    // Match the sitemap and article-page quality rules, and paginate so the
    // guide index does not silently omit published articles after the first 100.
    for(let offset=0;offset<50000;offset+=1000){
      const batch=await publicSupabase(env,"blog_articles?select=slug,title,category,excerpt,content,seo_description,tamil_title,published_at&status=eq.published&order=published_at.desc,slug.asc&limit=1000&offset="+offset);
      if(!batch?.length) break;
      articles.push(...batch.filter(isIndexableBlogArticle));
      if(batch.length<1000) break;
    }
  }catch(error){
    console.error("Blog index SEO lookup failed:",error?.message||error);
    return seoUnavailableResponse("Property guides");
  }
  const itemList=articles.map((item,index)=>({
    "@type":"ListItem","position":index+1,
    "url":canonical+"/"+encodeURIComponent(item.slug),
    "name":plainText(item.title)
  }));
  const data={
    "@context":"https://schema.org","@type":"CollectionPage",
    "@id":canonical+"#webpage","url":canonical,"name":title,
    "description":description,"inLanguage":["en-IN","ta-IN"],
    "publisher":{"@id":SITE_ORIGIN+"/#organization"},
    "mainEntity":{"@type":"ItemList","itemListOrder":"https://schema.org/ItemListOrderDescending","numberOfItems":itemList.length,"itemListElement":itemList}
  };
  let html=await assetsResponse.text();
  html=html.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(title)+"</title>");
  html=replaceMeta(html,"description",description);
  html=replaceMeta(html,"robots","index,follow");
  html=replaceMeta(html,"og:site_name","MrSa Properties");
  html=replaceMeta(html,"og:url",canonical);
  html=replaceMeta(html,"og:title",title);
  html=replaceMeta(html,"og:description",description);
  html=replaceMeta(html,"og:type","website");
  html=replaceMeta(html,"twitter:card","summary_large_image");
  html=replaceMeta(html,"twitter:title",title);
  html=replaceMeta(html,"twitter:description",description);
  const canonicalPattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
  const canonicalTag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
  html=canonicalPattern.test(html)?html.replace(canonicalPattern,canonicalTag):html.replace("</head>",canonicalTag+"\n</head>");
  html=html.replace("</head>",'<script id="mrsa-blog-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n</head>');
  return new Response(html,{status:200,headers:{
    "Content-Type":"text/html; charset=utf-8",
    "Cache-Control":"public, max-age=60, s-maxage=300",
    "X-Robots-Tag":"index, follow",
    "X-MrSa-SEO":"blog-index-metadata"
  }});
}

async function renderBlogSeo(request,env,assetsResponse,slug){
  let rows;
  try{
    rows=await publicSupabase(env,"blog_articles?select=title,slug,category,excerpt,content,seo_title,seo_description,tamil_title,published_at,updated_at&slug=eq."+encodeURIComponent(slug)+"&status=eq.published&limit=1");
  }catch(error){
    console.error("Blog SEO lookup failed:",error?.message||error);
    return seoUnavailableResponse("Guide");
  }
  const article=rows?.[0];
  if(!article) return new Response("Guide not found",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex, nofollow"}});
  const indexable=isIndexableBlogArticle(article);
  const title=plainText(article.seo_title||article.title)||"Property Guide";
  const description=Array.from(plainText(article.seo_description||article.excerpt||"Practical property guidance from MrSa Properties.")).slice(0,160).join("");
  const canonical=SITE_ORIGIN+"/blog/"+encodeURIComponent(article.slug);
  const data={
    "@context":"https://schema.org",
    "@type":"Article",
    "headline":plainText(article.title),
    "description":description,
    "articleSection":plainText(article.category)||"Property Guides",
    "inLanguage":(/[\u0B80-\u0BFF]/.test(plainText(article.tamil_title||article.title)+" "+plainText(article.content))?"ta-IN":"en-IN"),
    "datePublished":article.published_at||undefined,
    "dateModified":article.updated_at||article.published_at||undefined,
    "wordCount":blogWordCount(article.content),
    "author":{"@type":"Organization","name":"MrSa Properties","url":SITE_ORIGIN},
    "mainEntityOfPage":{"@type":"WebPage","@id":canonical},
    "publisher":{"@id":SITE_ORIGIN+"/#organization"}
  };
  const breadcrumbs={
    "@context":"https://schema.org",
    "@type":"BreadcrumbList",
    "itemListElement":[
      {"@type":"ListItem","position":1,"name":"Home","item":SITE_ORIGIN+"/"},
      {"@type":"ListItem","position":2,"name":"Property Guides","item":SITE_ORIGIN+"/blog"},
      {"@type":"ListItem","position":3,"name":plainText(article.title),"item":canonical}
    ]
  };
  let html=await assetsResponse.text();
  html=html.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(title+" | MrSa Properties")+"</title>");
  html=replaceMeta(html,"description",description);
  html=replaceMeta(html,"robots",indexable?"index,follow":"noindex,follow");
  html=replaceMeta(html,"og:site_name","MrSa Properties");
  html=replaceMeta(html,"og:url",canonical);
  html=replaceMeta(html,"og:title",title+" | MrSa Properties");
  html=replaceMeta(html,"og:description",description);
  html=replaceMeta(html,"og:type","article");
  html=replaceMeta(html,"twitter:card","summary");
  html=replaceMeta(html,"twitter:title",title+" | MrSa Properties");
  html=replaceMeta(html,"twitter:description",description);
  const canonicalPattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
  const canonicalTag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
  html=canonicalPattern.test(html)?html.replace(canonicalPattern,canonicalTag):html.replace("</head>",canonicalTag+"\n</head>");
  html=html.replace("</head>",'<script id="mrsa-blog-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n<script id="mrsa-blog-breadcrumb-jsonld" type="application/ld+json">'+safeJsonLd(breadcrumbs)+'</script>\n</head>');
  return new Response(html,{status:200,headers:{
    "Content-Type":"text/html; charset=utf-8",
    "Cache-Control":"public, max-age=60, s-maxage=300",
    "X-Robots-Tag":indexable?"index, follow":"noindex, follow",
    "X-MrSa-SEO":indexable?"blog-article-metadata":"blog-article-needs-content"
  }});
}


async function handlePublicPropertyAssistant(request,env){
  if(request.method!=="POST") return json({error:"Method not allowed."},405);
  const origin=request.headers.get("Origin");
  if(origin){
    try{if(new URL(origin).origin!==new URL(request.url).origin) return json({error:"Cross-origin requests are not allowed."},403);}
    catch{return json({error:"Invalid request origin."},403);}
  }
  let body;
  try{body=await request.json();}catch{return json({error:"Please enter a question."},400);}
  const question=String(body?.question||"").trim().slice(0,700);
  if(question.length<2) return json({error:"Please enter a little more detail."},400);
  const history=Array.isArray(body?.history)?body.history.slice(-6).filter(item=>
    item&&["user","assistant"].includes(item.role)&&typeof item.content==="string"
  ).map(item=>({role:item.role,content:item.content.trim().slice(0,700)})).filter(item=>item.content):[];
  if(!env.SUPABASE_URL||!env.SUPABASE_ANON_KEY) return json({error:"Property search is temporarily unavailable. Please contact MrSa on WhatsApp."},503);
  let listings=[];
  try{
    const endpoint=new URL(env.SUPABASE_URL.replace(/\/$/,"")+"/rest/v1/listings");
    endpoint.searchParams.set("select","id,title,city,locality,property_type,price_per_sqft,description");
    endpoint.searchParams.set("status","eq.approved");
    endpoint.searchParams.set("order","created_at.desc");
    endpoint.searchParams.set("limit","35");
    const response=await fetch(endpoint.toString(),{headers:{
      "apikey":env.SUPABASE_ANON_KEY,
      "Authorization":"Bearer "+env.SUPABASE_ANON_KEY,
      "Accept":"application/json"
    }});
    if(!response.ok) throw new Error("Approved property search failed.");
    const rows=await response.json();
    listings=Array.isArray(rows)?rows:[];
  }catch(error){
    console.error("MrSa assistant property lookup:",error?.message||error);
    return json({error:"I cannot reach the approved property list right now. Please try again or contact MrSa on WhatsApp."},503);
  }
  const inventory=listings.map((item,index)=>{
    const location=[item.locality,item.city].filter(Boolean).join(", ");
    const price=item.price_per_sqft!==null&&item.price_per_sqft!==undefined&&item.price_per_sqft!==""?"₹"+item.price_per_sqft+" per sq.ft":"Price not listed";
    const description=String(item.description||"").replace(/\s+/g," ").slice(0,180);
    return [
      (index+1)+". "+String(item.title||"Property").slice(0,140),
      location,
      item.property_type||"",
      price,
      description
    ].filter(Boolean).join(" | ");
  }).join("\n");
  let reply="";
  let aiAvailable=false;
  if(env.AI&&typeof env.AI.run==="function"){
    try{
      const messages=[
        {role:"system",content:
          "You are the helpful bilingual property assistant for MrSa Properties, Your Local Property Guide, serving Vellore and nearby towns in Tamil Nadu. Answer naturally in the language used by the buyer (Tamil or English; Tanglish is acceptable). Keep replies concise, friendly and practical. You may use ONLY the approved listing facts in the inventory below. Never invent property names, locations, prices, availability, approvals, ownership, dimensions or legal status. A listing being approved for publication does NOT mean its current availability or legal title is verified; ask the buyer to confirm current availability with MrSa. price_per_sqft is a per-square-foot rate, not a total property price. If no matching listing is present, ask for town, property type and budget and offer WhatsApp contact. MrSa does not list rentals. Do not give legal guarantees or claim that a title/document is clear; advise independent document verification. Never request OTPs, passwords, bank details or sensitive identity documents. Do not claim an enquiry has been saved. End with one useful next question when appropriate.\n\nAPPROVED LISTINGS (limited latest public inventory):\n"+(inventory||"No approved listing details were returned.")
        },
        ...history,
        {role:"user",content:question}
      ];
      const result=await env.AI.run("@cf/meta/llama-3.1-8b-instruct",{messages,max_tokens:360,temperature:0.2});
      reply=String(result?.response||"").trim();
      aiAvailable=Boolean(reply);
    }catch(error){
      console.error("MrSa Workers AI assistant:",error?.message||error);
    }
  }
  if(!reply){
    const terms=question.toLowerCase().split(/[^a-z0-9\u0B80-\u0BFF]+/i).filter(term=>term.length>2);
    const matches=listings.filter(item=>{
      const haystack=[item.title,item.city,item.locality,item.property_type].join(" ").toLowerCase();
      return terms.some(term=>haystack.includes(term));
    }).slice(0,4);
    if(matches.length){
      reply="Here are some approved MrSa listings that may match your question:\n"+matches.map(item=>{
        const location=[item.locality,item.city].filter(Boolean).join(", ");
        const price=item.price_per_sqft!==null&&item.price_per_sqft!==undefined?"₹"+item.price_per_sqft+"/sq.ft":"Price not listed";
        return "• "+(item.title||"Property")+" — "+[location,item.property_type,price].filter(Boolean).join(" · ");
      }).join("\n")+"\n\nPlease confirm current availability and full details with our team.";
    }else{
      reply="Vanakkam! I can help you explore approved MrSa properties. Please tell me your preferred town, property type (plot, land, house or commercial) and approximate budget. For a quick human response, you can contact our team on WhatsApp.";
    }
  }
  return json({reply,aiAvailable,listingsCount:listings.length});
}


async function renderPropertiesSeo(env,assetsResponse){
  const canonical=SITE_ORIGIN+"/properties";
  const title="Available Plots & Properties for Sale in Vellore | MrSa Properties";
  const description="Browse admin-reviewed plots, land, houses, villas, apartments and commercial properties for sale across Vellore, Katpadi and nearby Tamil Nadu towns. Compare locations and enquire with MrSa Properties.";
  let listings;
  try{
    listings=await publicSupabase(env,"listings?select=id,title,property_type,city,locality,price_per_sqft,area_sqft,description,created_at&status=eq.approved&order=created_at.desc&limit=24");
  }catch(error){
    console.error("Properties page prerender lookup failed:",error?.message||error);
    return seoUnavailableResponse("Property listings");
  }
  const rows=(listings||[]).filter(row=>row.id&&plainText(row.title));
  const listingHtml=rows.map(row=>{
    const name=plainText(row.title);
    const type=plainText(row.property_type)||"Property";
    const place=[row.locality,row.city].filter(Boolean).map(plainText).filter(Boolean).join(", ");
    const facts=[];
    if(Number(row.area_sqft)>0) facts.push(Number(row.area_sqft).toLocaleString("en-IN")+" sq ft");
    if(Number(row.price_per_sqft)>0) facts.push("₹"+Number(row.price_per_sqft).toLocaleString("en-IN")+"/sq ft");
    const summary=plainText(row.description);
    return '<li><h3><a href="'+SITE_ORIGIN+'/property/'+encodeURIComponent(row.id)+'">'+escapeHtml(name)+'</a></h3><p>'+escapeHtml([type,place].filter(Boolean).join(" · "))+'</p>'+(facts.length?'<p>'+escapeHtml(facts.join(" · "))+'</p>':"")+(summary?'<p>'+escapeHtml(Array.from(summary).slice(0,220).join(""))+'</p>':"")+'</li>';
  }).join("");
  const itemList=rows.map((row,index)=>({"@type":"ListItem","position":index+1,"name":plainText(row.title),"url":SITE_ORIGIN+"/property/"+encodeURIComponent(row.id)}));
  const data={"@context":"https://schema.org","@type":"CollectionPage","@id":canonical+"#webpage","url":canonical,"name":title,"description":description,"inLanguage":"en-IN","mainEntity":{"@type":"ItemList","itemListOrder":"https://schema.org/ItemListOrderDescending","numberOfItems":itemList.length,"itemListElement":itemList},"publisher":{"@id":SITE_ORIGIN+"/#organization"}};
  const fallback='<section id="mrsa-properties-prerender" aria-label="Property listings" style="max-width:1180px;margin:24px auto;padding:24px;color:#18304b;font-family:Arial,sans-serif;line-height:1.6"><p style="font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase">MRSA PROPERTIES · YOUR LOCAL PROPERTY GUIDE</p><h1>Available Plots &amp; Properties for Sale in Vellore</h1><p>Browse admin-reviewed plots, land, houses, villas, apartments and commercial properties across Vellore, Katpadi and nearby towns. Explore property details and contact MrSa Properties to confirm current availability.</p><nav aria-label="Popular property locations"><strong>Explore locations:</strong> <a href="'+SITE_ORIGIN+'/properties-in/vellore">Vellore</a> · <a href="'+SITE_ORIGIN+'/properties-in/katpadi">Katpadi</a> · <a href="'+SITE_ORIGIN+'/properties-in/gudiyatham">Gudiyatham</a> · <a href="'+SITE_ORIGIN+'/properties-in/ranipet">Ranipet</a> · <a href="'+SITE_ORIGIN+'/properties-in/arcot">Arcot</a></nav><h2>Recently added approved property listings</h2>'+(rows.length?'<ul style="padding-left:22px;display:grid;gap:14px">'+listingHtml+'</ul>':'<p>New property listings will appear here when approved. <a href="'+SITE_ORIGIN+'/contact">Contact MrSa Properties</a> for local property guidance.</p>')+'<p><a href="'+SITE_ORIGIN+'/buyer-safety">Read the property buyer safety checklist</a> · <a href="'+SITE_ORIGIN+'/blog">Explore property guides</a></p></section>';
  let html=await assetsResponse.text();
  html=html.replace(/<title>[^]*?<\/title>/i,"<title>"+escapeHtml(title)+"</title>");
  html=replaceMeta(html,"description",description);
  html=replaceMeta(html,"robots","index,follow");
  html=replaceMeta(html,"og:site_name","MrSa Properties");
  html=replaceMeta(html,"og:url",canonical);
  html=replaceMeta(html,"og:title",title);
  html=replaceMeta(html,"og:description",description);
  html=replaceMeta(html,"og:type","website");
  html=replaceMeta(html,"twitter:card","summary_large_image");
  html=replaceMeta(html,"twitter:title",title);
  html=replaceMeta(html,"twitter:description",description);
  const canonicalPattern=/<link\b(?=[^>]*\brel\s*=\s*(['"])canonical\1)[^>]*>/i;
  const canonicalTag='<link rel="canonical" href="'+escapeHtml(canonical)+'">';
  html=canonicalPattern.test(html)?html.replace(canonicalPattern,canonicalTag):html.replace("</head>",canonicalTag+"\n</head>");
  html=html.replace("</head>",'<script id="mrsa-properties-collection-jsonld" type="application/ld+json">'+safeJsonLd(data)+'</script>\n</head>');
  html=html.replace(/<div\s+id=["']root["']\s*>\s*<\/div>/i,fallback+'<div id="root"></div>');
  return new Response(html,{status:200,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=30, s-maxage=120","X-Robots-Tag":"index, follow","X-MrSa-SEO":"properties-prerender"}});
}

export default {
  async scheduled(controller,env,ctx){
    const clock=getIndiaClock(new Date(controller.scheduledTime||Date.now()));
    // Cloudflare counts outbound requests across one Worker execution. Run one
    // independent workload per 15-minute cycle so comment scans and draft
    // reconciliation cannot consume the publishing cycle's subrequest budget.
    // The cron trigger remains every minute; each selected slot repeats every 15 minutes.
    const slot=clock.minute%15;
    if(![0,2,4,6,8,10,12].includes(slot))return;
    ctx.waitUntil((async()=>{
      if(slot===0){
        try{const cycle=await runSocialAutomation(env);console.log("MrSa automatic publishing cycle:",JSON.stringify(cycle));}
        catch(error){console.error("MrSa social automation:",error?.message||error);}
        return;
      }
      if(slot===2){
        try{const batch=await generateDailySocialDrafts(env);console.log("MrSa scheduled queue reconciliation:",JSON.stringify(batch));}
        catch(error){console.error("MrSa scheduled queue reconciliation:",error?.message||error);}
        return;
      }
      if(slot===4){
        try{const dailyContent=await runDailyContentAutomation(env);console.log("MrSa daily content automation:",JSON.stringify(dailyContent));}
        catch(error){console.error("MrSa daily content automation:",error?.message||error);}
        return;
      }
      if(slot===6){
        try{const leadSync=await syncYoutubeCommentLeads(env);console.log("MrSa YouTube comment lead sync:",JSON.stringify(leadSync));}
        catch(error){console.error("MrSa YouTube comment lead sync:",error?.message||error);}
        return;
      }
      if(slot===8){
        try{const leadSync=await syncFacebookCommentLeads(env);console.log("MrSa Facebook comment lead sync:",JSON.stringify(leadSync));}
        catch(error){console.error("MrSa Facebook comment lead sync:",error?.message||error);}
        return;
      }
      if(slot===10){
        try{const leadSync=await syncInstagramCommentLeads(env);console.log("MrSa Instagram comment lead sync:",JSON.stringify(leadSync));}
        catch(error){console.error("MrSa Instagram comment lead sync:",error?.message||error);}
        return;
      }
      if(slot===12){
        try{const blogSocial=await runBlogSocialPublishing(env);console.log("MrSa one-time blog social publishing:",JSON.stringify(blogSocial));}
        catch(error){console.error("MrSa blog social publishing:",error?.message||error);}
      }
    })().catch(error=>console.error("MrSa scheduled workload:",error?.message||error)));
  },
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==="/api/public/assistant"){
      try{return await handlePublicPropertyAssistant(request,env);}
      catch(error){console.error("MrSa public assistant:",error?.message||error);return json({error:"The assistant is temporarily unavailable. Please contact MrSa on WhatsApp."},500);}
    }
    if(request.method==="GET"&&url.pathname==="/api/public/youtube-videos"){
      try{
        const pageToken=String(url.searchParams.get("pageToken")||"").slice(0,512);
        const data=await getPublicYouTubeVideos(env,pageToken);
        return new Response(JSON.stringify(data),{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=60","X-Content-Type-Options":"nosniff"}});
      }catch(error){
        return new Response(JSON.stringify({error:error?.message||"YouTube videos are temporarily unavailable."}),{status:503,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
      }
    }
    if(url.pathname==="/api/youtube/oauth/start"||url.pathname==="/api/youtube/oauth/callback"){
      try{return await handleYouTubeOAuth(request,env);}
      catch(error){
        console.error("YouTube OAuth handler failed:",error?.message||error);
        return youtubeOAuthResponse("<!doctype html><title>YouTube authorization failed</title><h1>YouTube authorization failed</h1><p>An unexpected error occurred. Check Worker logs without sharing OAuth credentials.</p>",500,{"Set-Cookie":clearYoutubeOAuthCookie()});
      }
    }
    if(url.pathname.startsWith("/api/instagram/")||url.pathname.startsWith("/api/facebook/")||url.pathname.startsWith("/api/social-automation/")||url.pathname.startsWith("/api/youtube/")){
      if(request.method==="OPTIONS") return new Response(null,{status:204,headers:{"Allow":"GET, POST, OPTIONS"}});
      try{return await handleApi(request,env);}
      catch(error){return json({error:error?.message||"Unexpected server error."},error instanceof HttpError?error.status:500);}
    }
    if(request.method==="GET"&&url.pathname==="/sitemap.xml"){
      try{return await buildDynamicSitemap(env,request);}
      catch(error){
        // Never return the bundled static sitemap as a successful fallback:
        // it can silently omit live property, locality and guide URLs.
        // A retryable failure is safer than publishing a misleading sitemap.
        console.error("Dynamic sitemap unavailable:",error?.message||error);
        return new Response(null,{status:503,headers:{
          "Content-Type":"application/xml; charset=utf-8",
          "Cache-Control":"no-store",
          "Retry-After":"300",
          "X-Robots-Tag":"noindex, nofollow"
        }});
      }
    }
    const notFoundHeaders={"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex, nofollow"};
    if(request.method==="GET"&&STATIC_PAGE_SEO[url.pathname]){
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderStaticPageSeo(assetsResponse,url.pathname);
    }
    if(request.method==="GET"&&url.pathname==="/videos"){
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderVideosSeo(assetsResponse);
    }
    if(request.method==="GET"&&url.pathname==="/properties"){
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderPropertiesSeo(env,assetsResponse);
    }
    const localityMatch=url.pathname.match(/^\/properties-in\/([a-z0-9-]+)$/i);
    if(request.method==="GET"&&localityMatch){
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderLocalitySeo(request,env,assetsResponse,localityMatch[1].toLowerCase());
    }
    if(request.method==="GET"&&url.pathname==="/blog"){
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderBlogIndexSeo(env,assetsResponse);
    }
    const blogMatch=url.pathname.match(/^\/blog\/([^/]+)$/i);
    if(request.method==="GET"&&blogMatch){
      let slug;
      try{slug=decodeURIComponent(blogMatch[1]);}catch{return new Response("Guide not found",{status:404,headers:notFoundHeaders});}
      if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) return new Response("Guide not found",{status:404,headers:notFoundHeaders});
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderBlogSeo(request,env,assetsResponse,slug);
    }
    const propertyMatch=url.pathname.match(/^\/property\/([^/]+)$/i);
    if(request.method==="GET"&&propertyMatch){
      let propertyId;
      try{propertyId=decodeURIComponent(propertyMatch[1]);}catch{return new Response("Property not found",{status:404,headers:notFoundHeaders});}
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(propertyId)) return new Response("Property not found",{status:404,headers:notFoundHeaders});
      const assetsResponse=await env.ASSETS.fetch(request);
      if(!assetsResponse.ok) return assetsResponse;
      return renderPropertySeo(request,env,assetsResponse,propertyId);
    }
    return env.ASSETS.fetch(request);
  }
};