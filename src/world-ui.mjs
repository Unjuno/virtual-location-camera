/**
 * Integrates world reconstruction with the existing location-photo UI.
 * The 3D world is a point cloud inferred from overlapping OBSERVED photographs
 * using an optional local Apache-2.0 MapAnything GPU model. World coordinates
 * are first-camera-relative; WGS84 is a label, NOT registered geometry.
 */
import {
  WorldPointRenderer,parseWorldPly,demoWorld,normalizedWorldCamera,
  normalizedWorldActor,translateWorldCamera,WORLD_FILE_LIMIT,
  WORLD_CAMERA_DEFAULT,WORLD_ACTOR_DEFAULT,normalizedSplatSize
} from "./world3d.mjs";
import {verifyWorldManifest} from "./world-manifest.mjs";

export function createWorldController({
  dom, actorImage, switchMode, currentMode, notify, refreshCapture,
  getLocation=()=>({lat:NaN,lon:NaN,bearing:0}),
  RendererClass=WorldPointRenderer
}){
  const $=id=>dom.getElementById(id);
  let renderer=null;
  let data=null;
  let fileLabel="";
  let plyBuffer=null;
  let verifiedManifest=null;
  let importSequence=0;
  let splatSize=normalizedSplatSize();
  let synthetic=false;
  let view=normalizedWorldCamera();
  let actor=normalizedWorldActor();
  let pointer=null;

  const active=()=>currentMode()==="world" && Boolean(data);
  const ready=()=>Boolean(data);
  const allowed=()=>synthetic||$("worldRights").checked;
  const status=message=>$("worldStatus").textContent=message;
  const credit=()=>{
    const label=String($("worldCredit").value||"").trim().replace(/[\r\n]/g," ").slice(0,100);
    const author=verifiedManifest?.sourcePhotoAttribution?.[0]?.creator;
    return synthetic?"SYNTHETIC DEMO · NOT A REAL LOCATION":
      "Predicted point cloud · "+(label||author||"user-provided licensed photographs")
      +" · location alignment not verified";
  };
  function ensure(){
    if(!renderer)renderer=new RendererClass($("worldCanvas"));
    return renderer;
  }
  function syncInputs(){
    const cameraFields=[["worldYaw",view.yaw,"°"],["worldPitch",view.pitch,"°"],["worldFov",view.fov,"°"]];
    for(const [id,value,suffix] of cameraFields){
      $(id).value=String(Math.round(value));
      $(id+"Value").textContent=Math.round(value)+suffix;
    }
    $("worldSplatSize").value=splatSize.toFixed(2);
    $("worldSplatSizeValue").textContent=splatSize.toFixed(2);
    const actorFields=[["worldActorX",actor.x],["worldActorY",actor.y],
      ["worldActorZ",actor.z],["worldActorHeight",actor.height]];
    for(const [id,value] of actorFields){
      $(id).value=String(Number(value.toFixed(1)));
      $(id+"Value").textContent=value.toFixed(1);
    }
  }
  function renderPreview(){
    if(!active())return;
    const canvas=$("worldCanvas");
    const r=ensure();
    r.setActor(actorImage);
    r.render(view,actor,960,540,splatSize);
    canvas.hidden=false;
  }
  function exportTo(context,width,height){
    if(!active())throw Error("World camera is not active.");
    const r=ensure();
    r.setActor(actorImage);
    r.render(view,actor,width,height,splatSize);
    context.drawImage($("worldCanvas"),0,0,width,height);
    // Restore a responsive preview without changing the world camera pose.
    renderPreview();
  }
  function syncMode(){
    const activeWorld=active();
    $("worldCanvas").hidden=!activeWorld;
    $("worldControls").hidden=!activeWorld;
    $("worldMode").disabled=!ready();
    $("worldMode").classList.toggle("selected",activeWorld);
    $("worldMode").setAttribute("aria-pressed",String(activeWorld));
    if(activeWorld)renderPreview();
  }
  function activateWorld(value,{isDemo=false,label="licensed point cloud"}={}){
    const r=ensure();
    r.load(value);
    data=value;
    synthetic=isDemo;
    fileLabel=label;
    verifiedManifest=null;
    $("worldManifestStatus").textContent=isDemo
      ? "架空の3Dデモには実世界の出典やGPS位置情報はありません。"
      : "PLYに対応する復元JSONを読み込むと、出典と推定GPS誤差を確認できます。";
    view=normalizedWorldCamera();
    actor=normalizedWorldActor();
    splatSize=normalizedSplatSize();
    syncInputs();
    $("worldMode").disabled=false;
    status((isDemo?"架空のサンプル（実在地点ではありません）":"複数写真から復元した3D点群")
      +"：頂点 "+value.count.toLocaleString()+" 個。"
      +" 撮影原点は最初の写真です。GPSへの3D整合は未検証。空白部分は補完しません。");
    switchMode("world");
    syncMode();
    refreshCapture();
  }
  async function loadPly(event){
    const file=event.target.files?.[0];
    event.target.value="";
    if(!file)return;
    if(!$("worldRights").checked){
      notify("3Dの元画像の利用権と出典を確認してください。",true);return;
    }
    if(!/\.ply$/i.test(file.name)||file.size<80||file.size>WORLD_FILE_LIMIT){
      notify("15MB以内のMapAnything出力PLYファイルが必要です。",true);return;
    }
    try{
      status("3D点群を検査しています…");
      const bytes=await file.arrayBuffer();
      const decoded=parseWorldPly(bytes);
      activateWorld(decoded,{isDemo:false,label:file.name});
      plyBuffer=bytes;
    }catch(error){
      status("3D世界を読み込めません："+error.message);
      notify(error.message,true);
    }
  }
  function loadDemo(){
    try{
      plyBuffer=null;
      activateWorld(demoWorld(),{isDemo:true,label:"synthetic city demo"});
    }catch(error){notify("架空の3Dサンプルの読み込み失敗："+error.message,true);}
  }
  function move(direction){
    if(!active())return;
    view=translateWorldCamera(view,direction);
    syncInputs();renderPreview();
    status("3Dカメラ "+[view.x,view.y,view.z].map(x=>x.toFixed(2)).join(",")
      +" （モデル相対単位）。空白部分は未観測です。");
  }
  function reset(){
    if(!ready())return;
    view=normalizedWorldCamera();
    actor=normalizedWorldActor();
    syncInputs();renderPreview();
  }
  function clear(){
    if(active())switchMode("map");
    renderer?.dispose();
    renderer=null;data=null;synthetic=false;fileLabel="";
    plyBuffer=null;verifiedManifest=null;
    importSequence++;
    $("worldManifestStatus").textContent="対応するPLYと同じ復元モデルのJSONを読み込んでください。";
    view=normalizedWorldCamera();actor=normalizedWorldActor();
    splatSize=normalizedSplatSize();
    syncInputs();syncMode();
    status("点群を解除しました。3D復元には重複する実景写真とMapAnythingローカルGPUが必要です。");
    refreshCapture();
  }
  function restore(snapshot){
    if(!ready() || !snapshot || snapshot.kind!=="multiview-reconstructed-pointcloud"){
      return false;
    }
    view=normalizedWorldCamera(snapshot.camera);
    actor=normalizedWorldActor(snapshot.person);
    splatSize=normalizedSplatSize(snapshot.pointSplatSize);
    syncInputs();
    if(active())renderPreview();
    return true;
  }
  function snapshot(){
    return {
      kind:"multiview-reconstructed-pointcloud",
      renderer:"webgl-observed-points",
      inputFileIncluded:false,
      pointCount:data?.count??0,
      sourceLabel:fileLabel,
      syntheticDemo:synthetic,
      origin:"first-input-camera",
      geographicRegistrationVerified:false,
      novelContentGenerated:false,
      camera:{...view},person:{...actor},pointSplatSize:splatSize,
      originalPhotoAttribution:credit(),
      verifiedProvenance:verifiedManifest
        ? {
          matchingPointCloudSha256:true,
          pointCloudSha256:verifiedManifest.sha256,
          sourceCount:verifiedManifest.sourceCount,
          model:verifiedManifest.model,
          photoAttributions:verifiedManifest.sourcePhotoAttribution,
          geographicAnchor:verifiedManifest.geographicAnchor,
          estimatedGpsAlignment:verifiedManifest.estimatedGpsAlignment,
          independentlyVerified:false
        }
        : null
    };
  }
  function init(){
    $("worldCommands").addEventListener("click",()=>{
      try{
        const point=getLocation();
        if(!Number.isFinite(point.lat)||!Number.isFinite(point.lon)
          ||point.lat<-90||point.lat>90||point.lon<-180||point.lon>180){
          throw new Error("地点の緯度経度を確認してください。");
        }
        const latitude=point.lat.toFixed(7);
        const longitude=point.lon.toFixed(7);
        const heading=Number.isFinite(point.bearing)?Math.round(point.bearing):0;
        const folder="./data/scene-"+latitude.replace(/[-.]/g,"_")
          +"_"+longitude.replace(/[-.]/g,"_");
        const command=[
          "# 写真の利用条件を確認したうえで、ローカル端末で実行",
          "node world/collect_street_images.mjs"
            +" --lat "+latitude+" --lon "+longitude
            +" --heading "+heading+" --radius 150 --count 6"
            +" --output "+folder+" --accept-image-rights",
          "# CUDA対応GPUとMapAnything Apache 2.0版が必要",
          "python world/reconstruct_world.py"
            +" --images "+folder+" --output "+folder+".ply"
            +" --lat "+latitude+" --lon "+longitude
            +" --accept-image-rights",
          "# 完了したら上のPLYと同名のJSONを読み込む"
        ].join("\n");
        $("worldCommandsPreview").hidden=false;
        $("worldCommandsPreview").textContent=command;
        notify("現在の位置を使った3D復元コマンドを作成しました。GPUで実行してください。");
      }catch(error){notify(error.message,true);}
    });
    $("worldUpload").addEventListener("change",loadPly);
    $("worldManifestUpload").addEventListener("change",async event=>{
      const file=event.target.files?.[0];
      event.target.value="";
      if(!file)return;
      if(!data || !plyBuffer || synthetic){
        notify("先にMapAnythingが生成したPLY点群を読み込んでください。",true);
        return;
      }
      if(file.size<100 || file.size>100_000 || !/\.json$/i.test(file.name)){
        notify("出典JSONは100KB以下の.jsonファイルにしてください。",true);
        return;
      }
      const sequence=++importSequence;
      const bytes=plyBuffer;
      const expected=data.count;
      try{
        $("worldManifestStatus").textContent="元のPLYとSHA-256ハッシュを照合しています…";
        const object=JSON.parse(await file.text());
        const record=await verifyWorldManifest(object,bytes,expected);
        if(importSequence!==sequence || plyBuffer!==bytes || data.count!==expected)return;
        verifiedManifest=record;
        const geo=record.estimatedGpsAlignment;
        const gps=geo
          ? "推定GPS RMSE "+geo.residualRmseMeters.toFixed(2)
            +"m（"+geo.cameraCount+"地点、位置合わせ未測量）"
          : record.geographicAnchor
            ? "GPSは撮影者が付けた位置ラベル。3Dへの整合未検証"
            : "GPS情報なし";
        const attributions=record.sourcePhotoAttribution.length
          ? " / 画像出典 "+record.sourcePhotoAttribution.length+"件"
          : " / 詳細な撮影者情報なし";
        $("worldManifestStatus").textContent="PLY SHA-256一致／モデル："+record.model
          +"／画像"+record.sourceCount+"枚"+attributions+"／"+gps
          +"。著作権と測量精度は第三者が認証したものではありません。";
        if(!String($("worldCredit").value||"").trim()){
          const author=record.sourcePhotoAttribution[0]?.creator;
          if(author)$("worldCredit").value=author.slice(0,100);
        }
        if(active())renderPreview();
      }catch(error){
        if(importSequence!==sequence)return;
        verifiedManifest=null;
        $("worldManifestStatus").textContent="出典JSONを照合できません："+error.message;
        notify("PLYと出典JSONの検証に失敗しました。",true);
      }
    });
    $("worldDemo").addEventListener("click",loadDemo);
    $("worldMode").addEventListener("click",()=>{if(ready())switchMode("world");});
    $("worldClear").addEventListener("click",clear);
    $("worldReset").addEventListener("click",reset);
    $("worldRights").addEventListener("change",refreshCapture);
    const directions={
      worldForward:"forward",worldBack:"back",
      worldLeft:"left",worldRight:"right",worldUp:"up",worldDown:"down"
    };
    for(const [id,direction] of Object.entries(directions))
      $(id).addEventListener("click",()=>move(direction));

    const camSliders={worldYaw:"yaw",worldPitch:"pitch",worldFov:"fov"};
    for(const [id,key] of Object.entries(camSliders)){
      $(id).addEventListener("input",()=>{
        if(!active())return;
        view=normalizedWorldCamera({...view,[key]:Number($(id).value)});
        syncInputs();renderPreview();
      });
    }
    $("worldSplatSize").addEventListener("input",()=>{
      if(!active())return;
      splatSize=normalizedSplatSize(Number($("worldSplatSize").value));
      syncInputs();renderPreview();
    });
    const actorSliders={
      worldActorX:"x",worldActorY:"y",worldActorZ:"z",worldActorHeight:"height"
    };
    for(const [id,key] of Object.entries(actorSliders)){
      $(id).addEventListener("input",()=>{
        if(!active())return;
        actor=normalizedWorldActor({...actor,[key]:Number($(id).value)});
        syncInputs();renderPreview();
      });
    }

    const canvas=$("worldCanvas");
    canvas.addEventListener("pointerdown",event=>{
      if(!active()||(event.pointerType==="mouse"&&event.button!==0))return;
      event.preventDefault();event.stopPropagation();
      pointer={id:event.pointerId,x:event.clientX,y:event.clientY,
        yaw:view.yaw,pitch:view.pitch};
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove",event=>{
      if(!active()||pointer?.id!==event.pointerId)return;
      const r=canvas.getBoundingClientRect();
      if(!(r.width>0&&r.height>0))return;
      view=normalizedWorldCamera({
        ...view,
        yaw:pointer.yaw-(event.clientX-pointer.x)/r.width*120,
        pitch:pointer.pitch+(event.clientY-pointer.y)/r.height*75
      });
      syncInputs();renderPreview();
    });
    for(const type of ["pointerup","pointercancel","lostpointercapture"]){
      canvas.addEventListener(type,()=>{pointer=null;});
    }
    dom.addEventListener("keydown",event=>{
      if(!active()||event.altKey||event.ctrlKey||event.metaKey)return;
      const tag=dom.activeElement?.tagName||"";
      if(/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(tag))return;
      const key=event.key.toLowerCase();
      const controls={w:"forward",s:"back",a:"left",d:"right",q:"down",e:"up"};
      if(controls[key]){
        event.preventDefault();
        move(controls[key]);
      }
    });
    syncInputs();
  }
  return {init,ready,active,allowed,credit,clear,syncMode,renderPreview,
    exportTo,snapshot,restore,loadDemo};
}
