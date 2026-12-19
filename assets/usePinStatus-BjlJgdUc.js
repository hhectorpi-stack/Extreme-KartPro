import{B as c,u as l,r as e,b1 as i,b2 as d}from"./index-BBQE_20C.js";/**
 * @license lucide-react v0.487.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=[["path",{d:"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z",key:"1s6t7t"}],["circle",{cx:"16.5",cy:"7.5",r:".5",fill:"currentColor",key:"w0ekpg"}]],S=c("key-round",f);function h(){const{getPinStatus:a}=l(),[o,n]=e.useState(()=>i?null:d()),[u,r]=e.useState(null),s=e.useCallback(()=>{a().then(t=>{n(t),r(null)},t=>r(t instanceof Error?t.message:"No se pudo consultar el servidor."))},[a]);return e.useEffect(()=>{s()},[s]),{status:o,error:u,reload:s}}export{S as K,h as u};
