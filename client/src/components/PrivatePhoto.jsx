import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import api from "../lib/api";

export default function PrivatePhoto({ endpoint, name = "Profile photo", className = "", refreshKey = 0 }) {
  const [src,setSrc]=useState("");
  useEffect(()=>{
    let active=true, objectUrl="";
    if(!endpoint){setSrc("");return;}
    api.get(endpoint,{responseType:"blob"}).then(r=>{
      if(!active)return;
      objectUrl=URL.createObjectURL(r.data);setSrc(objectUrl);
    }).catch(()=>{if(active)setSrc("");});
    return ()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl);};
  },[endpoint,refreshKey]);
  return <span className={`private-photo ${className}`}>{src?<img src={src} alt={name}/>:<UserRound size={20}/>}</span>;
}
