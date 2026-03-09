import { useState, useEffect, useMemo, useRef } from "react";

// ═══════════════════════════════════════════════════════════
// SUPABASE CLIENT
// ═══════════════════════════════════════════════════════════
const SUPABASE_URL = "https://kseqcckwhmfwmcdkpfep.supabase.co";
const SUPABASE_KEY = "sb_publishable_m7sYOHdXhtTE0dwnOCMbQw_D571Y63t";

async function sbFetch(path, options={}) {
  const { prefer, headers: extraHeaders, ...restOptions } = options;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...restOptions,
    headers: {
      "apikey":        SUPABASE_KEY,
      "Authorization": `Bearer ${SUPABASE_KEY}`,
      "Content-Type":  "application/json",
      "Prefer":        prefer || "return=representation",
      ...extraHeaders,
    },
  });
  if(!res.ok) {
    const e = await res.text();
    console.error("Supabase error:", e);
    return null;
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

// Supabase helpers
const db = {
  // Properties
  getProperties: (filters={}) => {
    let query = "properties?select=*&order=created_at.desc";
    if(filters.type)  query += `&type=eq.${filters.type}`;
    if(filters.city)  query += `&city=eq.${encodeURIComponent(filters.city)}`;
    return sbFetch(query);
  },
  insertProperty: (data) => sbFetch("properties", {
    method:"POST", body: JSON.stringify(data), prefer:"return=representation"
  }),
  // Enquiries
  insertEnquiry: (data) => sbFetch("enquiries", {
    method:"POST", body: JSON.stringify(data), prefer:"return=representation"
  }),
  getEnquiries: (agentId) => sbFetch(`enquiries?agent_id=eq.${agentId}&order=created_at.desc`),
  // Users
  insertUser: (data) => sbFetch("users", {
    method:"POST", body: JSON.stringify(data), prefer:"return=representation"
  }),
  // Storage — photo upload
  uploadPhoto: async (file) => {
    const ext  = file.name.split(".").pop();
    const name = `property_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const res  = await fetch(`${SUPABASE_URL}/storage/v1/object/property-images/${name}`, {
      method: "POST",
      headers: {
        "apikey":        SUPABASE_KEY,
        "Authorization": `Bearer ${SUPABASE_KEY}`,
        "Content-Type":  file.type,
        "x-upsert":      "true",
      },
      body: file,
    });
    if(!res.ok) { console.error("Upload failed:", await res.text()); return null; }
    return `${SUPABASE_URL}/storage/v1/object/public/property-images/${name}`;
  },
};

// ═══════════════════════════════════════════════════════════
// SHARED DATA
// ═══════════════════════════════════════════════════════════
const ALL_PROPERTIES = [
  { id:1,  title:"DHA Phase 6 Corner Villa",       type:"sale",       category:"House",      price:45000000, city:"Lahore",    area:"DHA Phase 6",     beds:5, baths:4, sqft:4500, marla:10, tag:"Featured",  agent:"Ahmed Raza",      phone:"0300-1234567", image:"https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80", verified:true },
  { id:2,  title:"Bahria Town Luxury Farmhouse",    type:"sale",       category:"Farmhouse",  price:85000000, city:"Islamabad", area:"Bahria Town",     beds:6, baths:5, sqft:6000, marla:40, tag:"New",        agent:"Sana Malik",      phone:"0321-9876543", image:"https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80", verified:true },
  { id:3,  title:"Gulshan-e-Iqbal 3-Bed Flat",     type:"rent",       category:"Apartment",  price:55000,    city:"Karachi",   area:"Gulshan-e-Iqbal", beds:3, baths:2, sqft:1400, marla:null, tag:"Hot Deal", agent:"Tariq Hussain",   phone:"0333-5556677", image:"https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80", verified:true },
  { id:4,  title:"F-7 Markaz Commercial Plaza",    type:"commercial", category:"Commercial", price:250000,   city:"Islamabad", area:"F-7 Markaz",      beds:null, baths:4, sqft:8000, marla:null, tag:"Commercial", agent:"Usman Khan", phone:"0345-1122334", image:"https://images.unsplash.com/photo-1486325212027-8081e485255e?w=800&q=80", verified:false },
  { id:5,  title:"Clifton Block 5 Studio Apt",     type:"rent",       category:"Apartment",  price:35000,    city:"Karachi",   area:"Clifton",         beds:1, baths:1, sqft:650,  marla:null, tag:"Available", agent:"Ayesha Siddiqui", phone:"0311-7778899", image:"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&q=80", verified:true },
  { id:6,  title:"Gulberg Greens 2-Kanal Plot",    type:"sale",       category:"Plot",       price:12000000, city:"Islamabad", area:"Gulberg Greens",  beds:null, baths:null, sqft:2000, marla:16, tag:"Featured", agent:"Bilal Chaudhry", phone:"0300-4445566", image:"https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=800&q=80", verified:true },
  { id:7,  title:"Model Town 5-Marla House",       type:"sale",       category:"House",      price:18500000, city:"Lahore",    area:"Model Town",      beds:3, baths:2, sqft:1100, marla:5,  tag:"New",        agent:"Nadia Qureshi",   phone:"0323-2233445", image:"https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&q=80", verified:true },
  { id:8,  title:"Saddar Office Space",            type:"commercial", category:"Commercial", price:120000,   city:"Rawalpindi",area:"Saddar",          beds:null, baths:2, sqft:1800, marla:null, tag:"Commercial", agent:"Kamran Ali",  phone:"0301-6677889", image:"https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&q=80", verified:false },
  { id:9,  title:"Hayatabad Phase 4 Bungalow",     type:"sale",       category:"House",      price:28000000, city:"Peshawar",  area:"Hayatabad",       beds:4, baths:3, sqft:2800, marla:8,  tag:"Featured",   agent:"Zara Khan",       phone:"0342-3344556", image:"https://images.unsplash.com/photo-1576941089067-2de3c901e126?w=800&q=80", verified:true },
  { id:10, title:"Bahria Heights 2-Bed Apartment", type:"rent",       category:"Apartment",  price:45000,    city:"Karachi",   area:"Bahria Town",     beds:2, baths:2, sqft:1100, marla:null, tag:"Available", agent:"Farhan Shah",     phone:"0312-5544332", image:"https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80", verified:true },
  { id:11, title:"I-8 Sector Residential Plot",   type:"sale",       category:"Plot",       price:9500000,  city:"Islamabad", area:"I-8 Sector",      beds:null, baths:null, sqft:1800, marla:10, tag:"New",   agent:"Rehan Mirza",     phone:"0333-1122334", image:"https://images.unsplash.com/photo-1464082354059-27db6ce50048?w=800&q=80", verified:false },
  { id:12, title:"Johar Town 10-Marla House",      type:"rent",       category:"House",      price:80000,    city:"Lahore",    area:"Johar Town",      beds:4, baths:3, sqft:2200, marla:10, tag:"Hot Deal",   agent:"Samina Akhtar",   phone:"0300-8877665", image:"https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=800&q=80", verified:true },
];

const DETAIL_PROPERTY = {
  ...ALL_PROPERTIES[0],
  address: "Street 14, Block D, DHA Phase 6, Lahore, Punjab",
  floors:2, garage:2, year:2019,
  agentFull:{ name:"Ahmed Raza", title:"Senior Property Consultant", phone:"0300-1234567", whatsapp:"923001234567", agency:"Prime Estates Lahore", avatar:"AR", rating:4.8, deals:142 },
  description:["This magnificent corner villa in DHA Phase 6 is a masterpiece of modern Pakistani architecture. Set on a prime 10-marla corner plot, the property enjoys natural light from three sides and exceptional ventilation throughout all five bedrooms.","The ground floor features a grand double-height entrance foyer, a formal drawing room, separate dining area, fully fitted modular kitchen with granite countertops, a guest bedroom with en-suite, and a large family lounge opening onto a landscaped rear garden.","The upper floor houses four spacious bedrooms including a lavish master suite with walk-in wardrobe and luxurious bathroom featuring imported fittings. A rooftop terrace offers sweeping views over the neighbourhood."],
  highlights:["Corner plot — 3-side open","30-foot front facing","Marble flooring throughout","Solar system installed","CCTV & intercom security","Landscaped garden"],
  amenities:[
    {cat:"Interior",icon:"🏠",items:["Modular Kitchen","Marble Flooring","Imported Fittings","Walk-in Wardrobe","False Ceiling","Built-in Wardrobes"]},
    {cat:"Utilities",icon:"⚡",items:["Solar Panels (10KW)","Generator Backup","Water Boring","Gas Connection","Sui Gas","Fibre Internet Ready"]},
    {cat:"Security",icon:"🔒",items:["24/7 Guard","CCTV Cameras","Intercom System","Boundary Wall","Security Alarm","Gated Community"]},
    {cat:"Outdoor",icon:"🌿",items:["Landscaped Garden","Rooftop Terrace","2-Car Garage","Servant Quarter","Outdoor Kitchen","Corner Plot"]},
  ],
  nearby:[
    {icon:"🏫",label:"LGS DHA Campus",dist:"0.4 km"},{icon:"🏥",label:"Doctors Hospital",dist:"1.1 km"},
    {icon:"🛒",label:"Packages Mall",dist:"2.3 km"},{icon:"🕌",label:"DHA Jamia Mosque",dist:"0.2 km"},
    {icon:"🌳",label:"DHA Park Phase 6",dist:"0.6 km"},{icon:"⛽",label:"PSO Station",dist:"0.3 km"},
  ],
  images:[
    "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1200&q=85",
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=1200&q=85",
    "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=1200&q=85",
    "https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1200&q=85",
    "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=1200&q=85",
    "https://images.unsplash.com/photo-1600210492493-0946911123ea?w=1200&q=85",
  ],
  similar:[
    {id:7,title:"Model Town 5-Marla House",price:18500000,beds:3,baths:2,marla:5,image:"https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=500&q=80"},
    {id:9,title:"Hayatabad Phase 4 Bungalow",price:28000000,beds:4,baths:3,marla:8,image:"https://images.unsplash.com/photo-1576941089067-2de3c901e126?w=500&q=80"},
    {id:12,title:"Johar Town 10-Marla House",price:80000,beds:4,baths:3,marla:10,image:"https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=500&q=80"},
  ],
};

const CITIES_LIST  = ["Lahore","Karachi","Islamabad","Rawalpindi","Peshawar","Quetta","Multan","Faisalabad"];
const AREAS_MAP    = {Lahore:["DHA Phase 1","DHA Phase 5","DHA Phase 6","Bahria Town","Model Town","Gulberg","Johar Town"],Karachi:["DHA Karachi","Clifton","Gulshan-e-Iqbal","Bahria Town Karachi","North Nazimabad","PECHS"],Islamabad:["F-6","F-7","F-8","F-10","F-11","E-7","G-9","G-10","Bahria Town","Gulberg Greens","I-8"],Rawalpindi:["Bahria Town","DHA","Saddar","Westridge","Chaklala Scheme","Satellite Town"],Peshawar:["Hayatabad","University Town","Saddar","Cantt","Gulbahar"],Quetta:["Satellite Town","Jinnah Town","Cantt"],Multan:["DHA Multan","Gulgasht Colony","Cantt"],Faisalabad:["Peoples Colony","Samanabad","Jinnah Colony"]};
const PROP_TYPES   = [{value:"house",label:"House",icon:"🏠"},{value:"apartment",label:"Apartment",icon:"🏢"},{value:"plot",label:"Plot",icon:"📐"},{value:"commercial",label:"Commercial",icon:"🏪"},{value:"farmhouse",label:"Farmhouse",icon:"🌳"},{value:"office",label:"Office",icon:"💼"}];
const AMENITY_LIST = ["Electricity Backup","Solar Panels","Boring / Water Pump","Gas Connection","Sui Gas","Internet Ready","CCTV Cameras","Intercom System","24/7 Guard","Gated Community","Servant Quarter","Boundary Wall","Modular Kitchen","Marble Flooring","Central A/C","Fitted Wardrobes","Elevator / Lift","Rooftop Terrace","Lawn / Garden","Swimming Pool"];
const TAG_COLORS   = {Featured:{bg:"#fef3c7",text:"#92400e",dot:"#f59e0b"},New:{bg:"#dcfce7",text:"#14532d",dot:"#16a34a"},"Hot Deal":{bg:"#fee2e2",text:"#7f1d1d",dot:"#ef4444"},Commercial:{bg:"#dbeafe",text:"#1e3a8a",dot:"#3b82f6"},Available:{bg:"#ede9fe",text:"#4c1d95",dot:"#7c3aed"}};

function fmtPrice(price,type){
  const perMo = type==="rent"||type==="commercial";
  const base = price>=10000000?`PKR ${(price/10000000).toFixed(1)} Cr`:price>=100000?`PKR ${(price/100000).toFixed(1)} Lac`:`PKR ${price.toLocaleString()}`;
  return perMo?base+"/mo":base;
}
function fmtPriceFull(price){
  if(price>=10000000)return`PKR ${(price/10000000).toFixed(2)} Crore`;
  if(price>=100000)return`PKR ${(price/100000).toFixed(1)} Lac`;
  return`PKR ${price.toLocaleString()}`;
}
function fmtPriceShort(v){const n=parseInt((v+"").replace(/,/g,""))||0;if(n>=10000000)return`${(n/10000000).toFixed(1)}Cr`;if(n>=100000)return`${(n/100000).toFixed(0)}L`;return n>0?n.toLocaleString():"";}

// ═══════════════════════════════════════════════════════════
// SHARED NAV
// ═══════════════════════════════════════════════════════════
function Navbar({ page, setPage, scrolled, user, setUser, setListingFilter }) {
  const [dropOpen, setDropOpen] = useState(false);
  const light = !scrolled && page==="home";
  const textCol = light ? "rgba(255,255,255,0.88)" : "#475569";
  const hoverCol = light ? "#fff" : "#16a34a";

  function navClick(label, target) {
    if(label==="Buy")        setListingFilter("Buy");
    else if(label==="Rent")  setListingFilter("Rent");
    else if(label==="Commercial") setListingFilter("Commercial");
    else                     setListingFilter("All");
    setPage(target);
  }

  return (
    <nav style={{position:"fixed",top:0,left:0,right:0,zIndex:100,
      background:light?"transparent":"rgba(255,255,255,0.97)",
      backdropFilter:light?"none":"blur(14px)",
      borderBottom:light?"none":"1px solid #e2ece2",
      transition:"all 0.3s ease",padding:"0 40px",height:58,
      display:"flex",alignItems:"center",justifyContent:"space-between",
      boxShadow:light?"none":"0 1px 12px rgba(0,0,0,0.05)"}}>
      <div onClick={()=>setPage("home")} style={{fontFamily:"'Playfair Display',serif",fontWeight:800,
        fontSize:22,color:light?"#fff":"#0f172a",cursor:"pointer",userSelect:"none"}}>
        <span style={{color:"#16a34a"}}>Aashi</span>ana
      </div>
      <div style={{display:"flex",gap:24,alignItems:"center"}}>
        {[["Buy","listings"],["Rent","listings"],["Sell","post"],["Commercial","listings"],["Agents","agents"]].map(([label,target])=>(
          <span key={label} onClick={()=>navClick(label,target)}
            style={{color:textCol,fontSize:14,fontWeight:500,cursor:"pointer",userSelect:"none",transition:"color 0.2s"}}
            onMouseEnter={e=>e.target.style.color=hoverCol}
            onMouseLeave={e=>e.target.style.color=textCol}>
            {label}
          </span>
        ))}

        {user ? (
          /* ── Logged-in avatar + dropdown ── */
          <div style={{position:"relative"}}>
            <div onClick={()=>setDropOpen(o=>!o)}
              style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",
                background:light?"rgba(255,255,255,0.14)":"#f0fdf4",
                border:light?"1px solid rgba(255,255,255,0.28)":"1px solid #bbf7d0",
                borderRadius:100,padding:"5px 14px 5px 6px",userSelect:"none"}}>
              <div style={{width:28,height:28,borderRadius:"50%",background:"linear-gradient(135deg,#16a34a,#15803d)",
                display:"flex",alignItems:"center",justifyContent:"center",
                fontWeight:700,fontSize:12,color:"#fff",flexShrink:0}}>
                {user.name.split(" ").map(w=>w[0]).join("").slice(0,2).toUpperCase()}
              </div>
              <span style={{fontSize:13,fontWeight:600,color:light?"#fff":"#0f172a",maxWidth:100,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                {user.name.split(" ")[0]}
              </span>
              <span style={{fontSize:10,color:light?"rgba(255,255,255,0.6)":"#94a3b8"}}>▾</span>
            </div>
            {dropOpen&&(
              <div style={{position:"absolute",top:"calc(100% + 8px)",right:0,background:"#fff",borderRadius:14,
                boxShadow:"0 12px 40px rgba(15,23,42,0.14)",border:"1px solid #e2ece2",
                minWidth:200,overflow:"hidden",zIndex:200,animation:"fadeUp 0.2s ease both"}}>
                <div style={{padding:"14px 16px",borderBottom:"1px solid #f1f5f9",background:"#f8faf8"}}>
                  <div style={{fontWeight:700,fontSize:13,color:"#0f172a"}}>{user.name}</div>
                  <div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>{user.email}</div>
                  {user.roles&&user.roles.length>0&&(
                    <div style={{display:"flex",gap:4,marginTop:6,flexWrap:"wrap"}}>
                      {user.roles.map(r=>(
                        <span key={r} style={{background:"#dcfce7",color:"#14532d",fontSize:9,fontWeight:700,borderRadius:100,padding:"2px 8px"}}>
                          {{buyer:"🏠",renter:"🔑",seller:"📋"}[r]} {r.charAt(0).toUpperCase()+r.slice(1)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {[["🏠 My Listings","post"],["📊 My Dashboard","dashboard"],["❤️ Saved Properties","listings"],["🔔 Alerts","listings"],["⚙️ Settings","home"]].map(([l,t])=>(
                  <div key={l} onClick={()=>{setPage(t);setDropOpen(false);}}
                    style={{padding:"11px 16px",fontSize:13,color:"#475569",cursor:"pointer",transition:"background 0.15s"}}
                    onMouseEnter={e=>e.currentTarget.style.background="#f8faf8"}
                    onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                    {l}
                  </div>
                ))}
                <div style={{borderTop:"1px solid #f1f5f9"}}>
                  <div onClick={()=>{setUser(null);setDropOpen(false);}}
                    style={{padding:"11px 16px",fontSize:13,color:"#ef4444",cursor:"pointer",fontWeight:600,transition:"background 0.15s"}}
                    onMouseEnter={e=>e.currentTarget.style.background="#fef2f2"}
                    onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                    🚪 Sign Out
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* ── Guest buttons ── */
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            <button onClick={()=>setPage("auth")}
              style={{background:"transparent",color:light?"rgba(255,255,255,0.88)":"#475569",
                border:light?"1px solid rgba(255,255,255,0.3)":"1px solid #e2e8f0",
                borderRadius:10,padding:"8px 18px",fontSize:13,fontWeight:500,cursor:"pointer"}}>
              Sign In
            </button>
            <button onClick={()=>setPage("auth")}
              style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",
                borderRadius:10,padding:"9px 20px",fontSize:13,fontWeight:600,cursor:"pointer"}}>
              + List Property
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}

function Footer({ setPage }) {
  return (
    <footer style={{background:"#0a2016",padding:"44px 48px 28px",color:"#4b7a5f"}}>
      <div style={{maxWidth:1100,margin:"0 auto"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",
          borderBottom:"1px solid #0f2d1c",paddingBottom:28,marginBottom:22}}>
          <div>
            <div style={{fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:22,color:"#fff",marginBottom:8}}>
              <span style={{color:"#4ade80"}}>Aashi</span>ana
            </div>
            <p style={{fontSize:12,color:"#4b7a5f",maxWidth:240,lineHeight:1.7}}>Pakistan's most trusted online property marketplace.</p>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:36}}>
            {[
              {title:"Properties",links:[["Buy","listings"],["Rent","listings"],["Plots","listings"],["Commercial","listings"]]},
              {title:"Cities",links:[["Lahore","listings"],["Karachi","listings"],["Islamabad","listings"],["Rawalpindi","listings"]]},
              {title:"Company",links:[["Post Property","post"],["Find Agents","agents"],["About Us","home"],["Contact","home"]]},
            ].map(col=>(
              <div key={col.title}>
                <div style={{color:"#fff",fontWeight:600,fontSize:13,marginBottom:12}}>{col.title}</div>
                {col.links.map(([l,t])=>(
                  <div key={l} onClick={()=>setPage(t)}
                    style={{color:"#4b7a5f",fontSize:12,marginBottom:8,cursor:"pointer"}}>{l}</div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#2d5c3e"}}>
          <span>© 2026 Aashiana. All rights reserved. | Registered in Pakistan</span>
          <span>Privacy · Terms · Cookies</span>
        </div>
      </div>
    </footer>
  );
}

// ═══════════════════════════════════════════════════════════
// HOME PAGE
// ═══════════════════════════════════════════════════════════
function HomePage({ setPage, setDetailId, setListingFilter }) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery]       = useState("");
  const [heroLoaded, setHeroLoaded]         = useState(false);

  useEffect(()=>{ setTimeout(()=>setHeroLoaded(true),100); },[]);

  const filtered = ALL_PROPERTIES.filter(p => {
    const matchCat = activeCategory==="All"||(activeCategory==="Buy"&&p.type==="sale")||(activeCategory==="Rent"&&p.type==="rent")||(activeCategory==="Commercial"&&p.type==="commercial")||(activeCategory==="Plots"&&p.category==="Plot");
    const matchSrch = !searchQuery||p.title.toLowerCase().includes(searchQuery.toLowerCase())||p.area.toLowerCase().includes(searchQuery.toLowerCase())||p.city.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat&&matchSrch;
  }).slice(0,6);

  return (
    <div style={{background:"#f8f7f4",minHeight:"100vh"}}>
      {/* HERO */}
      <div style={{position:"relative",height:"92vh",minHeight:580,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,background:"url('https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1900&q=85') center/cover no-repeat"}}/>
        <div style={{position:"absolute",inset:0,background:"linear-gradient(135deg,rgba(3,38,20,0.82) 0%,rgba(5,60,30,0.55) 60%,rgba(15,23,42,0.4) 100%)"}}/>
        <div style={{position:"absolute",right:"6%",top:"14%",width:320,height:320,borderRadius:"50%",border:"1px solid rgba(22,163,74,0.3)",opacity:heroLoaded?1:0,transition:"opacity 1.2s ease 0.5s"}}/>
        <div style={{position:"absolute",right:"9%",top:"18%",width:240,height:240,borderRadius:"50%",border:"1px solid rgba(22,163,74,0.2)",opacity:heroLoaded?1:0,transition:"opacity 1.2s ease 0.7s"}}/>
        <div style={{position:"absolute",top:110,right:52,background:"rgba(22,163,74,0.14)",border:"1px solid rgba(22,163,74,0.4)",borderRadius:14,padding:"14px 20px",textAlign:"right",opacity:heroLoaded?1:0,transition:"opacity 0.8s ease 0.9s"}}>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:19,color:"#86efac",fontWeight:700,direction:"rtl"}}>اپنا گھر تلاش کریں</div>
          <div style={{color:"rgba(255,255,255,0.45)",fontSize:11,marginTop:3}}>Find your home across Pakistan</div>
        </div>
        <div style={{position:"relative",zIndex:2,textAlign:"center",maxWidth:780,padding:"0 24px"}}>
          <div className="ht" style={{animationDelay:"0.1s",display:"inline-block",background:"rgba(22,163,74,0.18)",border:"1px solid rgba(22,163,74,0.45)",color:"#86efac",borderRadius:100,padding:"6px 18px",fontSize:12,fontWeight:600,letterSpacing:"0.1em",textTransform:"uppercase",marginBottom:22}}>
            🏠 Pakistan's Trusted Property Marketplace
          </div>
          <h1 className="ht" style={{animationDelay:"0.2s",fontFamily:"'Playfair Display',serif",fontSize:"clamp(34px,6vw,64px)",fontWeight:800,color:"#fff",lineHeight:1.12,marginBottom:18,letterSpacing:"-1px"}}>
            Buy, Rent & Sell<br/><span style={{color:"#4ade80"}}>Properties in Pakistan</span>
          </h1>
          <p className="ht" style={{animationDelay:"0.35s",color:"rgba(255,255,255,0.68)",fontSize:16,fontWeight:300,marginBottom:36,lineHeight:1.65}}>
            From DHA villas to Bahria apartments — discover verified listings across Lahore, Karachi, Islamabad & beyond.
          </p>
          <div className="ht" style={{animationDelay:"0.5s",background:"#fff",borderRadius:16,padding:"8px 8px 8px 18px",display:"flex",alignItems:"center",gap:10,boxShadow:"0 24px 64px rgba(0,0,0,0.3)"}}>
            <svg width="18" height="18" fill="none" stroke="#94a3b8" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)}
              placeholder="Search city, area, or society…"
              style={{flex:1,border:"none",fontSize:14,color:"#0f172a",background:"transparent",outline:"none",fontFamily:"inherit"}}/>
            <div style={{width:1,height:26,background:"#e2e8f0"}}/>
            <select style={{border:"none",fontSize:13,color:"#475569",background:"transparent",padding:"0 8px",cursor:"pointer",fontFamily:"inherit"}}>
              <option>Any Type</option><option>House</option><option>Apartment</option><option>Plot</option><option>Commercial</option><option>Farmhouse</option>
            </select>
            <button onClick={()=>{setListingFilter("All");setPage("listings");}}
              style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:10,padding:"11px 24px",fontSize:14,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap"}}>
              Search
            </button>
          </div>
          <div className="ht" style={{animationDelay:"0.65s",marginTop:14,display:"flex",gap:8,justifyContent:"center",flexWrap:"wrap"}}>
            {["🏙️ Lahore","🌊 Karachi","🏛️ Islamabad","🏙️ Rawalpindi","🌿 Peshawar","🏜️ Quetta"].map(city=>(
              <span key={city} onClick={()=>{setSearchQuery(city.split(" ")[1]);setPage("listings");}}
                style={{background:"rgba(255,255,255,0.12)",color:"rgba(255,255,255,0.82)",borderRadius:100,padding:"5px 14px",fontSize:12,cursor:"pointer",border:"1px solid rgba(255,255,255,0.18)",backdropFilter:"blur(4px)"}}>
                {city}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* STATS */}
      <div style={{background:"linear-gradient(135deg,#064e3b,#065f46)",padding:"44px 40px"}}>
        <div style={{maxWidth:1100,margin:"0 auto",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:24}}>
          {[{label:"Properties Listed",value:"38,000+"},{label:"Cities Covered",value:"120+"},{label:"Happy Buyers",value:"75,000+"},{label:"Expert Agents",value:"4,200+"}].map((s,i)=>(
            <div key={s.label} style={{textAlign:"center"}}>
              <div style={{fontFamily:"'Playfair Display',serif",fontSize:34,fontWeight:800,color:"#4ade80",lineHeight:1}}>{s.value}</div>
              <div style={{color:"#6ee7b7",fontSize:12,marginTop:8,letterSpacing:"0.04em"}}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* CATEGORIES */}
      <div style={{maxWidth:1200,margin:"0 auto",padding:"60px 24px 0"}}>
        <div style={{textAlign:"center",marginBottom:36}}>
          <div style={{color:"#16a34a",fontWeight:600,fontSize:12,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:8}}>Browse by Category</div>
          <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:32,fontWeight:800,color:"#0f172a"}}>What Are You Looking For?</h2>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:14,marginBottom:60}}>
          {[{icon:"🏠",label:"Houses",count:"12,400+",filter:"Buy"},{icon:"🏢",label:"Apartments",count:"8,200+",filter:"Buy"},{icon:"📐",label:"Plots",count:"9,500+",filter:"Buy"},{icon:"🏪",label:"Commercial",count:"3,100+",filter:"Commercial"},{icon:"🌳",label:"Farmhouses",count:"1,800+",filter:"Buy"}].map((cat,i)=>(
            <div key={cat.label} onClick={()=>{setListingFilter(cat.filter);setPage("listings");}}
              style={{background:"#fff",borderRadius:16,padding:"22px 14px",textAlign:"center",cursor:"pointer",
                boxShadow:"0 2px 12px rgba(0,0,0,0.06)",transition:"box-shadow 0.2s,transform 0.2s"}}
              onMouseEnter={e=>{e.currentTarget.style.boxShadow="0 12px 32px rgba(22,163,74,0.15)";e.currentTarget.style.transform="translateY(-4px)";}}
              onMouseLeave={e=>{e.currentTarget.style.boxShadow="0 2px 12px rgba(0,0,0,0.06)";e.currentTarget.style.transform="translateY(0)";}}>
              <div style={{fontSize:30,marginBottom:8}}>{cat.icon}</div>
              <div style={{fontWeight:700,color:"#0f172a",fontSize:14,marginBottom:4}}>{cat.label}</div>
              <div style={{color:"#16a34a",fontSize:12,fontWeight:600}}>{cat.count}</div>
            </div>
          ))}
        </div>
      </div>

      {/* FEATURED */}
      <div style={{maxWidth:1200,margin:"0 auto",padding:"0 24px 72px"}}>
        <div style={{display:"flex",alignItems:"flex-end",justifyContent:"space-between",marginBottom:32}}>
          <div>
            <div style={{color:"#16a34a",fontWeight:600,fontSize:12,letterSpacing:"0.12em",textTransform:"uppercase",marginBottom:8}}>Handpicked for You</div>
            <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:34,fontWeight:800,color:"#0f172a",lineHeight:1.15}}>Featured<br/>Properties</h2>
          </div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            {["All","Buy","Rent","Commercial","Plots"].map(cat=>(
              <button key={cat} onClick={()=>setActiveCategory(cat)}
                style={{padding:"7px 16px",borderRadius:100,fontSize:13,fontWeight:500,cursor:"pointer",border:"1.5px solid",
                  borderColor:activeCategory===cat?"#16a34a":"#e2e8f0",
                  background:activeCategory===cat?"#16a34a":"#fff",
                  color:activeCategory===cat?"#fff":"#475569",transition:"all 0.2s"}}>
                {cat}
              </button>
            ))}
          </div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:22}}>
          {filtered.map((p,i)=>(
            <HomeCard key={p.id} p={p} index={i} onClick={()=>{setDetailId(p.id);setPage("detail");}}/>
          ))}
        </div>
        <div style={{textAlign:"center",marginTop:44}}>
          <button onClick={()=>{setListingFilter(activeCategory==="Plots"?"Buy":activeCategory);setPage("listings");}}
            style={{background:"transparent",border:"2px solid #0f172a",color:"#0f172a",padding:"13px 36px",borderRadius:12,fontSize:14,fontWeight:600,cursor:"pointer",transition:"all 0.2s"}}
            onMouseEnter={e=>{e.target.style.background="#0f172a";e.target.style.color="#fff";}}
            onMouseLeave={e=>{e.target.style.background="transparent";e.target.style.color="#0f172a";}}>
            View All Listings →
          </button>
        </div>
      </div>

      {/* CTA */}
      <div style={{background:"linear-gradient(135deg,#16a34a,#15803d)",padding:"60px 40px",textAlign:"center"}}>
        <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:34,fontWeight:800,color:"#fff",marginBottom:12,letterSpacing:"-0.5px"}}>اپنی جائیداد فروخت کریں یا کرایہ پر دیں</h2>
        <p style={{color:"rgba(255,255,255,0.8)",fontSize:15,marginBottom:6}}>List your property · reach thousands of buyers across Pakistan</p>
        <p style={{color:"rgba(255,255,255,0.6)",fontSize:13,marginBottom:28}}>Free listing for the first 30 days</p>
        <button onClick={()=>setPage("post")}
          style={{background:"#fff",color:"#15803d",border:"none",padding:"14px 44px",borderRadius:12,fontSize:15,fontWeight:700,cursor:"pointer",boxShadow:"0 8px 28px rgba(0,0,0,0.15)"}}>
          List Your Property Free →
        </button>
      </div>
    </div>
  );
}

function HomeCard({ p, index, onClick }) {
  const [hov,setHov]=useState(false);
  const tag=TAG_COLORS[p.tag]||TAG_COLORS.Available;
  return (
    <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)} onClick={onClick}
      style={{background:"#fff",borderRadius:18,overflow:"hidden",cursor:"pointer",
        transform:hov?"translateY(-7px)":"translateY(0)",
        boxShadow:hov?"0 24px 48px rgba(15,23,42,0.14)":"0 4px 18px rgba(15,23,42,0.07)",
        transition:"transform 0.3s cubic-bezier(0.34,1.56,0.64,1),box-shadow 0.3s"}}>
      <div style={{position:"relative",height:200,overflow:"hidden"}}>
        <img src={p.image} alt={p.title}
          style={{width:"100%",height:"100%",objectFit:"cover",transform:hov?"scale(1.07)":"scale(1)",transition:"transform 0.5s ease"}}/>
        <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.48) 0%,transparent 55%)"}}/>
        <div style={{position:"absolute",top:10,left:10,background:tag.bg,color:tag.text,fontSize:10,fontWeight:700,borderRadius:100,padding:"3px 10px",display:"flex",alignItems:"center",gap:4}}>
          <div style={{width:5,height:5,borderRadius:"50%",background:tag.dot}}/>{p.tag}
        </div>
        <div style={{position:"absolute",top:10,right:10,background:"rgba(255,255,255,0.92)",backdropFilter:"blur(6px)",borderRadius:100,padding:"3px 10px",fontSize:10,fontWeight:700,color:"#0f172a",textTransform:"uppercase",letterSpacing:"0.06em"}}>
          {p.type==="sale"?"For Sale":p.type==="rent"?"For Rent":"Commercial"}
        </div>
        <div style={{position:"absolute",bottom:10,left:13,fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:"#fff",textShadow:"0 1px 6px rgba(0,0,0,0.5)"}}>
          {fmtPrice(p.price,p.type)}
        </div>
      </div>
      <div style={{padding:"14px 16px 16px"}}>
        <h3 style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:15,color:"#0f172a",marginBottom:5}}>{p.title}</h3>
        <p style={{color:"#94a3b8",fontSize:12,marginBottom:12,display:"flex",alignItems:"center",gap:4}}>
          📍 {p.area}, {p.city}
        </p>
        <div style={{display:"flex",alignItems:"center",gap:12,fontSize:12,color:"#64748b",borderTop:"1px solid #f1f5f9",paddingTop:10}}>
          {p.beds!==null&&<span>🛏 {p.beds}</span>}
          {p.baths!==null&&<span>🚿 {p.baths}</span>}
          {p.marla&&<span>📐 {p.marla}M</span>}
          <span style={{marginLeft:"auto",fontSize:11,color:"#94a3b8"}}>{p.agent}</span>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// LISTINGS PAGE
// ═══════════════════════════════════════════════════════════
function ListingsPage({ setPage, setDetailId, initialFilter }) {
  const [view,setView]=useState("grid");
  const [search,setSearch]=useState("");
  const [city,setCity]=useState("All Cities");
  const [propType,setPropType]=useState("All Types");
  const [listingType,setListingType]=useState(initialFilter||"All");
  const [priceRange,setPriceRange]=useState([0,100000000]);
  const [sortBy,setSortBy]=useState("Newest First");
  const [bedsFilter,setBedsFilter]=useState("Any");
  const [page,setPageNum]=useState(1);
  const [sidebarOpen,setSidebarOpen]=useState(true);
  const [dbProperties, setDbProperties] = useState(null); // null = loading, [] = empty
  const [dbError, setDbError] = useState(false);
  const PER=9;

  // Fetch from Supabase on mount
  useEffect(()=>{
    db.getProperties().then(data=>{
      if(data && data.length > 0) setDbProperties(data);
      else { setDbProperties([]); setDbError(data===null); }
    }).catch(()=>{ setDbProperties([]); setDbError(true); });
  },[]);

  // Use real DB data if available, else fall back to demo data
  const sourceData = (dbProperties && dbProperties.length > 0) ? dbProperties : ALL_PROPERTIES;
  const isLive = dbProperties && dbProperties.length > 0;

  // Sync if parent filter changes
  useEffect(()=>{ if(initialFilter) setListingType(initialFilter); },[initialFilter]);

  const filtered=useMemo(()=>{
    let r=sourceData.filter(p=>{
      if(city!=="All Cities"&&p.city!==city)return false;
      if(propType!=="All Types"&&p.category!==propType)return false;
      if(listingType==="Buy"&&p.type!=="sale")return false;
      if(listingType==="Rent"&&p.type!=="rent")return false;
      if(listingType==="Commercial"&&p.type!=="commercial")return false;
      if(p.price<priceRange[0]||p.price>priceRange[1])return false;
      if(bedsFilter!=="Any"&&p.beds!==null&&p.beds<+bedsFilter)return false;
      if(search&&!p.title.toLowerCase().includes(search.toLowerCase())&&!p.area.toLowerCase().includes(search.toLowerCase())&&!p.city.toLowerCase().includes(search.toLowerCase()))return false;
      return true;
    });
    if(sortBy==="Price: Low to High")r.sort((a,b)=>a.price-b.price);
    if(sortBy==="Price: High to Low")r.sort((a,b)=>b.price-a.price);
    return r;
  },[city,propType,listingType,priceRange,bedsFilter,search,sortBy,sourceData]);

  const totalPages=Math.max(1,Math.ceil(filtered.length/PER));
  const paginated=filtered.slice((page-1)*PER,page*PER);
  const clearAll=()=>{setCity("All Cities");setPropType("All Types");setListingType("All");setBedsFilter("Any");setPriceRange([0,100000000]);setSearch("");setPageNum(1);};

  const pct=v=>((v-0)/(100000000-0))*100;

  return (
    <div style={{background:"#f1f5f1",minHeight:"100vh",paddingTop:58}}>

      {/* Live DB banner */}
      {isLive && (
        <div style={{background:"#064e3b",color:"#4ade80",textAlign:"center",padding:"6px",fontSize:12,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:6}}>
          <div style={{width:7,height:7,borderRadius:"50%",background:"#4ade80",animation:"pulse 2s infinite"}}/>
          Live Data — Aashiana Database se load ho raha hai
        </div>
      )}
      {dbProperties===null && (
        <div style={{background:"#fffbeb",color:"#92400e",textAlign:"center",padding:"6px",fontSize:12,fontWeight:600}}>
          ⏳ Database se data load ho raha hai...
        </div>
      )}

      {/* SEARCH HEADER */}
      <div style={{background:"linear-gradient(135deg,#064e3b,#065f46)",padding:"24px 32px"}}>
        <div style={{maxWidth:1300,margin:"0 auto"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
            <div style={{flex:1,background:"rgba(255,255,255,0.12)",borderRadius:12,padding:"10px 16px",display:"flex",alignItems:"center",gap:10,border:"1px solid rgba(255,255,255,0.2)"}}>
              <span style={{color:"rgba(255,255,255,0.5)"}}>🔍</span>
              <input value={search} onChange={e=>{setSearch(e.target.value);setPageNum(1);}}
                placeholder="Search city, area, society…"
                style={{flex:1,background:"transparent",border:"none",color:"#fff",fontSize:14,outline:"none",fontFamily:"inherit"}}/>
            </div>
            <select value={city} onChange={e=>{setCity(e.target.value);setPageNum(1);}}
              style={{background:"rgba(255,255,255,0.12)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:12,padding:"10px 14px",fontSize:13,color:"#fff",cursor:"pointer",fontFamily:"inherit"}}>
              <option>All Cities</option>
              {CITIES_LIST.map(c=><option key={c} style={{color:"#0f172a"}}>{c}</option>)}
            </select>
            <select value={propType} onChange={e=>{setPropType(e.target.value);setPageNum(1);}}
              style={{background:"rgba(255,255,255,0.12)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:12,padding:"10px 14px",fontSize:13,color:"#fff",cursor:"pointer",fontFamily:"inherit"}}>
              <option>All Types</option>
              {["House","Apartment","Plot","Commercial","Farmhouse"].map(t=><option key={t} style={{color:"#0f172a"}}>{t}</option>)}
            </select>
          </div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            {["All","Buy","Rent","Commercial"].map(t=>(
              <button key={t} onClick={()=>{setListingType(t);setPageNum(1);}}
                style={{padding:"7px 18px",borderRadius:100,fontSize:13,fontWeight:500,cursor:"pointer",border:"1.5px solid",fontFamily:"inherit",
                  borderColor:listingType===t?"#4ade80":"rgba(255,255,255,0.25)",
                  background:listingType===t?"#4ade80":"rgba(255,255,255,0.1)",
                  color:listingType===t?"#14532d":"rgba(255,255,255,0.85)"}}>
                {t}
              </button>
            ))}
            <div style={{marginLeft:"auto",color:"rgba(255,255,255,0.6)",fontSize:13}}>
              <span style={{color:"#4ade80",fontWeight:600}}>{filtered.length}</span> properties found
            </div>
          </div>
        </div>
      </div>

      <div style={{maxWidth:1300,margin:"0 auto",padding:"22px 28px",display:"flex",gap:22,alignItems:"flex-start"}}>
        {/* SIDEBAR */}
        {sidebarOpen&&(
          <div style={{width:250,flexShrink:0,background:"#fff",borderRadius:16,padding:"18px",boxShadow:"0 2px 12px rgba(0,0,0,0.06)"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
              <span style={{fontWeight:700,fontSize:13,color:"#0f172a"}}>🔧 Filters</span>
              <button onClick={clearAll} style={{fontSize:11,color:"#ef4444",background:"none",border:"none",cursor:"pointer",fontWeight:600}}>Clear All</button>
            </div>
            {/* Price range */}
            <div style={{marginBottom:18,paddingBottom:18,borderBottom:"1px solid #f1f5f9"}}>
              <div style={{fontSize:11,fontWeight:700,color:"#0f172a",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.07em"}}>Price Range</div>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:8,fontSize:11,color:"#16a34a",fontWeight:600}}>
                <span>{fmtPriceShort(priceRange[0])||"0"}</span><span>{fmtPriceShort(priceRange[1])}</span>
              </div>
              <div style={{position:"relative",height:4,background:"#e2e8f0",borderRadius:4}}>
                <div style={{position:"absolute",height:"100%",background:"linear-gradient(90deg,#16a34a,#4ade80)",borderRadius:4,left:`${pct(priceRange[0])}%`,right:`${100-pct(priceRange[1])}%`}}/>
                {[0,1].map(i=>(
                  <input key={i} type="range" min={0} max={100000000} step={500000} value={priceRange[i]}
                    onChange={e=>{const v=[...priceRange];v[i]=+e.target.value;if(i===0&&v[0]>v[1])v[0]=v[1];if(i===1&&v[1]<v[0])v[1]=v[0];setPriceRange(v);setPageNum(1);}}
                    style={{position:"absolute",width:"100%",height:"100%",opacity:0,cursor:"pointer",margin:0}}/>
                ))}
                {[0,1].map(i=>(
                  <div key={i} style={{position:"absolute",top:"50%",left:`${pct(priceRange[i])}%`,transform:"translate(-50%,-50%)",width:15,height:15,borderRadius:"50%",background:"#fff",border:"2px solid #16a34a",boxShadow:"0 1px 6px rgba(0,0,0,0.15)",pointerEvents:"none"}}/>
                ))}
              </div>
            </div>
            {/* Type */}
            <div style={{marginBottom:18,paddingBottom:18,borderBottom:"1px solid #f1f5f9"}}>
              <div style={{fontSize:11,fontWeight:700,color:"#0f172a",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.07em"}}>Property Type</div>
              {["All Types","House","Apartment","Plot","Commercial","Farmhouse"].map(t=>(
                <label key={t} onClick={()=>{setPropType(t);setPageNum(1);}}
                  style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",fontSize:13,color:propType===t?"#16a34a":"#475569",fontWeight:propType===t?600:400,marginBottom:8}}>
                  <div style={{width:15,height:15,borderRadius:4,border:`2px solid ${propType===t?"#16a34a":"#cbd5e1"}`,background:propType===t?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    {propType===t&&<svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>}
                  </div>{t}
                </label>
              ))}
            </div>
            {/* City */}
            <div style={{marginBottom:18,paddingBottom:18,borderBottom:"1px solid #f1f5f9"}}>
              <div style={{fontSize:11,fontWeight:700,color:"#0f172a",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.07em"}}>City</div>
              {["All Cities",...CITIES_LIST.slice(0,6)].map(c=>(
                <label key={c} onClick={()=>{setCity(c);setPageNum(1);}}
                  style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",fontSize:13,color:city===c?"#16a34a":"#475569",fontWeight:city===c?600:400,marginBottom:8}}>
                  <div style={{width:15,height:15,borderRadius:"50%",border:`2px solid ${city===c?"#16a34a":"#cbd5e1"}`,background:city===c?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    {city===c&&<div style={{width:5,height:5,borderRadius:"50%",background:"#fff"}}/>}
                  </div>{c}
                </label>
              ))}
            </div>
            {/* Beds */}
            <div>
              <div style={{fontSize:11,fontWeight:700,color:"#0f172a",marginBottom:10,textTransform:"uppercase",letterSpacing:"0.07em"}}>Bedrooms</div>
              <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                {["Any","1","2","3","4","5+"].map(b=>(
                  <button key={b} onClick={()=>{setBedsFilter(b);setPageNum(1);}}
                    style={{padding:"5px 10px",borderRadius:8,fontSize:12,fontWeight:500,cursor:"pointer",border:"1.5px solid",fontFamily:"inherit",
                      borderColor:bedsFilter===b?"#16a34a":"#e2e8f0",background:bedsFilter===b?"#16a34a":"#fff",color:bedsFilter===b?"#fff":"#475569"}}>
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MAIN */}
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <button onClick={()=>setSidebarOpen(!sidebarOpen)}
                style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:10,padding:"7px 14px",fontSize:13,cursor:"pointer",color:"#475569",fontFamily:"inherit"}}>
                🔧 {sidebarOpen?"Hide":"Show"} Filters
              </button>
              <span style={{fontSize:13,color:"#94a3b8"}}>
                Showing <b style={{color:"#0f172a"}}>{paginated.length}</b> of <b style={{color:"#0f172a"}}>{filtered.length}</b>
              </span>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <select value={sortBy} onChange={e=>setSortBy(e.target.value)}
                style={{border:"1px solid #e2e8f0",borderRadius:10,padding:"7px 12px",fontSize:13,color:"#475569",background:"#fff",cursor:"pointer",fontFamily:"inherit"}}>
                {["Newest First","Price: Low to High","Price: High to Low"].map(o=><option key={o}>{o}</option>)}
              </select>
              <div style={{display:"flex",background:"#fff",border:"1px solid #e2e8f0",borderRadius:10,overflow:"hidden"}}>
                {[["grid","⊞"],["list","≡"]].map(([v,ic])=>(
                  <button key={v} onClick={()=>setView(v)}
                    style={{padding:"7px 13px",border:"none",cursor:"pointer",fontSize:16,fontFamily:"inherit",
                      background:view===v?"#16a34a":"transparent",color:view===v?"#fff":"#94a3b8"}}>
                    {ic}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {paginated.length===0?(
            <div style={{textAlign:"center",padding:"70px 0",color:"#94a3b8"}}>
              <div style={{fontSize:50,marginBottom:14}}>🔍</div>
              <div style={{fontSize:16,fontWeight:600,color:"#475569",marginBottom:6}}>No properties found</div>
              <button onClick={clearAll} style={{marginTop:12,background:"#16a34a",color:"#fff",border:"none",borderRadius:10,padding:"9px 22px",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Clear Filters</button>
            </div>
          ):view==="grid"?(
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(270px,1fr))",gap:18}}>
              {paginated.map((p,i)=><ListingGridCard key={p.id} p={p} index={i} onClick={()=>{setDetailId(p.id);setPage("detail");}}/>)}
            </div>
          ):(
            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              {paginated.map((p,i)=><ListingListCard key={p.id} p={p} index={i} onClick={()=>{setDetailId(p.id);setPage("detail");}}/>)}
            </div>
          )}

          {totalPages>1&&(
            <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:32}}>
              <button onClick={()=>setPageNum(p=>Math.max(1,p-1))} disabled={page===1}
                style={{padding:"7px 16px",borderRadius:10,border:"1px solid #e2e8f0",background:"#fff",cursor:page===1?"not-allowed":"pointer",color:page===1?"#cbd5e1":"#475569",fontSize:13,fontFamily:"inherit"}}>← Prev</button>
              {Array.from({length:totalPages},(_,i)=>i+1).map(pg=>(
                <button key={pg} onClick={()=>setPageNum(pg)}
                  style={{width:34,height:34,borderRadius:10,border:"1px solid",fontSize:13,cursor:"pointer",fontFamily:"inherit",
                    borderColor:page===pg?"#16a34a":"#e2e8f0",background:page===pg?"#16a34a":"#fff",color:page===pg?"#fff":"#475569",fontWeight:page===pg?700:400}}>
                  {pg}
                </button>
              ))}
              <button onClick={()=>setPageNum(p=>Math.min(totalPages,p+1))} disabled={page===totalPages}
                style={{padding:"7px 16px",borderRadius:10,border:"1px solid #e2e8f0",background:"#fff",cursor:page===totalPages?"not-allowed":"pointer",color:page===totalPages?"#cbd5e1":"#475569",fontSize:13,fontFamily:"inherit"}}>Next →</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ListingGridCard({ p, index, onClick }) {
  const [hov,setHov]=useState(false);
  const [saved,setSaved]=useState(false);
  const tag=TAG_COLORS[p.tag]||TAG_COLORS.Available;
  return (
    <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)} onClick={onClick}
      style={{background:"#fff",borderRadius:16,overflow:"hidden",cursor:"pointer",
        transform:hov?"translateY(-5px)":"translateY(0)",
        boxShadow:hov?"0 18px 40px rgba(15,23,42,0.13)":"0 2px 14px rgba(15,23,42,0.06)",
        transition:"transform 0.3s cubic-bezier(0.34,1.56,0.64,1),box-shadow 0.3s"}}>
      <div style={{position:"relative",height:190,overflow:"hidden"}}>
        <img src={p.image} alt={p.title} style={{width:"100%",height:"100%",objectFit:"cover",transform:hov?"scale(1.07)":"scale(1)",transition:"transform 0.5s ease"}}/>
        <div style={{position:"absolute",inset:0,background:"linear-gradient(to top,rgba(0,0,0,0.45) 0%,transparent 55%)"}}/>
        <button onClick={e=>{e.stopPropagation();setSaved(!saved);}}
          style={{position:"absolute",top:10,right:10,width:30,height:30,borderRadius:"50%",background:saved?"#ef4444":"rgba(255,255,255,0.9)",border:"none",cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",justifyContent:"center"}}>
          {saved?"♥":"♡"}
        </button>
        <div style={{position:"absolute",top:10,left:10,background:tag.bg,color:tag.text,fontSize:10,fontWeight:700,borderRadius:100,padding:"3px 9px",display:"flex",alignItems:"center",gap:3}}>
          <div style={{width:5,height:5,borderRadius:"50%",background:tag.dot}}/>{p.tag}
        </div>
        <div style={{position:"absolute",bottom:10,left:12,fontFamily:"'Playfair Display',serif",fontSize:17,fontWeight:700,color:"#fff",textShadow:"0 1px 6px rgba(0,0,0,0.5)"}}>
          {fmtPrice(p.price,p.type)}
        </div>
      </div>
      <div style={{padding:"13px 15px 15px"}}>
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:4}}>
          <h3 style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:14,color:"#0f172a",flex:1,marginRight:6,lineHeight:1.3}}>{p.title}</h3>
          {p.verified&&<span style={{color:"#16a34a",fontSize:14,flexShrink:0}}>✅</span>}
        </div>
        <p style={{color:"#94a3b8",fontSize:12,marginBottom:11,display:"flex",alignItems:"center",gap:3}}>📍 {p.area}, {p.city}</p>
        <div style={{display:"flex",alignItems:"center",gap:10,fontSize:11,color:"#64748b",borderTop:"1px solid #f1f5f9",paddingTop:9}}>
          {p.beds!==null&&<span>🛏 {p.beds}</span>}
          {p.baths!==null&&<span>🚿 {p.baths}</span>}
          {p.marla&&<span>📐 {p.marla}M</span>}
          <span style={{marginLeft:"auto",fontSize:10,color:"#94a3b8"}}>{p.agent}</span>
        </div>
      </div>
    </div>
  );
}

function ListingListCard({ p, index, onClick }) {
  const [hov,setHov]=useState(false);
  const tag=TAG_COLORS[p.tag]||TAG_COLORS.Available;
  return (
    <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)} onClick={onClick}
      style={{background:"#fff",borderRadius:14,overflow:"hidden",cursor:"pointer",display:"flex",
        boxShadow:hov?"0 10px 30px rgba(15,23,42,0.11)":"0 2px 10px rgba(15,23,42,0.05)",
        transform:hov?"translateX(4px)":"translateX(0)",transition:"all 0.22s ease"}}>
      <div style={{position:"relative",width:220,flexShrink:0,overflow:"hidden"}}>
        <img src={p.image} alt={p.title} style={{width:"100%",height:"100%",objectFit:"cover",transform:hov?"scale(1.05)":"scale(1)",transition:"transform 0.4s ease"}}/>
        <div style={{position:"absolute",top:8,left:8,background:tag.bg,color:tag.text,fontSize:9,fontWeight:700,borderRadius:100,padding:"2px 8px"}}>{p.tag}</div>
      </div>
      <div style={{padding:"16px 18px",flex:1,display:"flex",flexDirection:"column",justifyContent:"space-between"}}>
        <div>
          <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:4}}>
            <div>
              <div style={{fontSize:10,fontWeight:700,color:p.type==="rent"?"#7c3aed":p.type==="commercial"?"#2563eb":"#16a34a",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:3}}>
                {p.type==="sale"?"For Sale":p.type==="rent"?"For Rent":"Commercial"}
                {p.verified&&" ✅"}
              </div>
              <h3 style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:16,color:"#0f172a",marginBottom:4}}>{p.title}</h3>
              <p style={{color:"#94a3b8",fontSize:12,display:"flex",alignItems:"center",gap:3}}>📍 {p.area}, {p.city}</p>
            </div>
            <div style={{textAlign:"right",flexShrink:0}}>
              <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700,color:"#0f172a"}}>{fmtPrice(p.price,p.type)}</div>
              {p.marla&&<div style={{fontSize:10,color:"#94a3b8",marginTop:1}}>{p.marla} Marla</div>}
            </div>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",borderTop:"1px solid #f1f5f9",paddingTop:10}}>
          <div style={{display:"flex",gap:14,fontSize:12,color:"#64748b"}}>
            {p.beds!==null&&<span>🛏 {p.beds} Beds</span>}
            {p.baths!==null&&<span>🚿 {p.baths} Baths</span>}
            <span>📐 {p.sqft?.toLocaleString()} sqft</span>
          </div>
          <div style={{display:"flex",gap:8}}>
            <span style={{fontSize:12,color:"#64748b"}}>📞 {p.phone}</span>
            <button onClick={e=>{e.stopPropagation();onClick();}}
              style={{background:"#16a34a",color:"#fff",border:"none",borderRadius:8,padding:"5px 14px",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
              View →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// DETAIL PAGE
// ═══════════════════════════════════════════════════════════
function DetailPage({ setPage }) {
  const p = DETAIL_PROPERTY;
  const [activeTab,setActiveTab]=useState("Overview");
  const [saved,setSaved]=useState(false);
  const [lightbox,setLightbox]=useState(false);
  const [activeImg,setActiveImg]=useState(0);
  const [formSent,setFormSent]=useState(false);
  const [formLoading,setFormLoading]=useState(false);
  const [form,setForm]=useState({name:"",phone:"",email:"",message:"I am interested in this property. Please contact me.",purpose:"Buy"});
  const tabs=["Overview","Amenities","Location","Similar"];

  function submitForm(){
    if(!form.name||!form.phone)return;
    setFormLoading(true);
    db.insertEnquiry({
      from_name:   form.name,
      from_phone:  form.phone,
      from_email:  form.email,
      message:     form.message,
      purpose:     form.purpose,
      property_id: DETAIL_PROPERTY.id,
      agent_id:    DETAIL_PROPERTY.agentFull?.id || 1,
    }).finally(()=>{ setFormLoading(false); setFormSent(true); });
  }

  return (
    <div style={{background:"#f4f7f4",minHeight:"100vh",paddingTop:58}}>
      {/* breadcrumb */}
      <div style={{background:"#fff",borderBottom:"1px solid #e7f3e8",padding:"10px 36px",display:"flex",alignItems:"center",gap:6,fontSize:12,color:"#94a3b8"}}>
        <span onClick={()=>setPage("home")} style={{cursor:"pointer",color:"#94a3b8"}}>Home</span>
        <span>›</span>
        <span onClick={()=>setPage("listings")} style={{cursor:"pointer",color:"#94a3b8"}}>Listings</span>
        <span>›</span>
        <span style={{color:"#0f172a",fontWeight:600}}>DHA Phase 6 Villa</span>
      </div>

      <div style={{maxWidth:1240,margin:"0 auto",padding:"24px 28px"}}>
        {/* HEADER */}
        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:16,gap:16}}>
          <div style={{flex:1}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,flexWrap:"wrap"}}>
              <span style={{background:"#dcfce7",color:"#14532d",fontSize:11,fontWeight:700,borderRadius:100,padding:"3px 12px",textTransform:"uppercase"}}>For Sale</span>
              <span style={{background:"#fef3c7",color:"#78350f",fontSize:11,fontWeight:700,borderRadius:100,padding:"3px 12px"}}>⭐ Featured</span>
              <span style={{fontSize:11,color:"#16a34a",fontWeight:600}}>✅ Verified Listing</span>
            </div>
            <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#0f172a",lineHeight:1.2,marginBottom:6}}>{p.title}</h1>
            <p style={{color:"#64748b",fontSize:13}}>📍 {p.address}</p>
          </div>
          <div style={{textAlign:"right",flexShrink:0}}>
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#0f172a"}}>{fmtPriceFull(p.price)}</div>
            <div style={{color:"#94a3b8",fontSize:11,marginTop:2}}>PKR {Math.round(p.price/p.marla).toLocaleString()} / Marla</div>
            <div style={{display:"flex",gap:8,marginTop:10,justifyContent:"flex-end"}}>
              <button onClick={()=>setSaved(!saved)}
                style={{padding:"7px 14px",borderRadius:10,fontSize:13,fontWeight:600,cursor:"pointer",border:"1.5px solid",fontFamily:"inherit",
                  borderColor:saved?"#ef4444":"#e2e8f0",background:saved?"#fef2f2":"#fff",color:saved?"#ef4444":"#475569"}}>
                {saved?"♥ Saved":"♡ Save"}
              </button>
              <button style={{padding:"7px 14px",borderRadius:10,fontSize:13,fontWeight:600,cursor:"pointer",border:"1.5px solid #e2e8f0",background:"#fff",color:"#475569",fontFamily:"inherit"}}>
                🔗 Share
              </button>
            </div>
          </div>
        </div>

        {/* GALLERY */}
        <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gridTemplateRows:"230px 230px",gap:6,borderRadius:18,overflow:"hidden",marginBottom:20}}>
          <div style={{gridRow:"1/3",position:"relative",overflow:"hidden",cursor:"pointer"}} onClick={()=>{setActiveImg(0);setLightbox(true);}}>
            <img src={p.images[0]} alt="main" style={{width:"100%",height:"100%",objectFit:"cover",transition:"transform 0.4s"}}
              onMouseEnter={e=>e.target.style.transform="scale(1.04)"} onMouseLeave={e=>e.target.style.transform="scale(1)"}/>
            <div style={{position:"absolute",bottom:12,left:12,background:"rgba(0,0,0,0.55)",backdropFilter:"blur(8px)",color:"#fff",borderRadius:10,padding:"5px 13px",fontSize:11,fontWeight:600}}>
              📷 {p.images.length} Photos
            </div>
          </div>
          {[1,2,3,4].map(idx=>(
            <div key={idx} style={{position:"relative",overflow:"hidden",cursor:"pointer"}} onClick={()=>{setActiveImg(idx);setLightbox(true);}}>
              <img src={p.images[idx]||p.images[0]} alt="" style={{width:"100%",height:"100%",objectFit:"cover",transition:"transform 0.35s"}}
                onMouseEnter={e=>e.target.style.transform="scale(1.06)"} onMouseLeave={e=>e.target.style.transform="scale(1)"}/>
              {idx===4&&<div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.5)",display:"flex",alignItems:"center",justifyContent:"center"}}><span style={{color:"#fff",fontWeight:700,fontSize:20}}>+{p.images.length-4}</span></div>}
            </div>
          ))}
        </div>

        {/* Lightbox */}
        {lightbox&&(
          <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.95)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={()=>setLightbox(false)}>
            <button onClick={e=>{e.stopPropagation();setActiveImg((activeImg-1+p.images.length)%p.images.length);}} style={{position:"absolute",left:20,background:"rgba(255,255,255,0.15)",border:"none",color:"#fff",width:48,height:48,borderRadius:"50%",fontSize:22,cursor:"pointer"}}>‹</button>
            <img src={p.images[activeImg]} alt="" onClick={e=>e.stopPropagation()} style={{maxHeight:"88vh",maxWidth:"88vw",borderRadius:12,objectFit:"contain"}}/>
            <button onClick={e=>{e.stopPropagation();setActiveImg((activeImg+1)%p.images.length);}} style={{position:"absolute",right:20,background:"rgba(255,255,255,0.15)",border:"none",color:"#fff",width:48,height:48,borderRadius:"50%",fontSize:22,cursor:"pointer"}}>›</button>
            <button onClick={()=>setLightbox(false)} style={{position:"absolute",top:18,right:18,background:"rgba(255,255,255,0.15)",border:"none",color:"#fff",width:38,height:38,borderRadius:"50%",fontSize:18,cursor:"pointer"}}>✕</button>
            <div style={{position:"absolute",bottom:20,display:"flex",gap:8}}>
              {p.images.map((_,i)=><div key={i} onClick={e=>{e.stopPropagation();setActiveImg(i);}} style={{width:i===activeImg?24:8,height:8,borderRadius:100,background:i===activeImg?"#4ade80":"rgba(255,255,255,0.35)",cursor:"pointer",transition:"all 0.2s"}}/>)}
            </div>
          </div>
        )}

        {/* STATS BAR */}
        <div style={{background:"#fff",borderRadius:14,padding:"14px 22px",display:"flex",alignItems:"center",marginBottom:22,boxShadow:"0 2px 10px rgba(15,23,42,0.05)",overflowX:"auto"}}>
          {[{icon:"🛏",l:"Bedrooms",v:p.beds+" Beds"},{icon:"🚿",l:"Bathrooms",v:p.baths+" Baths"},{icon:"📐",l:"Plot Size",v:p.marla+" Marla"},{icon:"🏠",l:"Built-up",v:p.sqft.toLocaleString()+" sqft"},{icon:"🏢",l:"Floors",v:p.floors+" Floors"},{icon:"🚗",l:"Parking",v:p.garage+" Cars"},{icon:"📅",l:"Year Built",v:p.year}].map((s,i,arr)=>(
            <div key={s.l} style={{flex:1,textAlign:"center",padding:"0 10px",minWidth:75,borderRight:i<arr.length-1?"1px solid #f1f5f9":"none"}}>
              <div style={{fontSize:20,marginBottom:3}}>{s.icon}</div>
              <div style={{fontWeight:700,fontSize:12,color:"#0f172a"}}>{s.v}</div>
              <div style={{fontSize:10,color:"#94a3b8",marginTop:1}}>{s.l}</div>
            </div>
          ))}
        </div>

        {/* BODY */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 310px",gap:22,alignItems:"flex-start"}}>
          <div>
            {/* TABS */}
            <div style={{display:"flex",gap:4,background:"#fff",borderRadius:14,padding:5,boxShadow:"0 2px 8px rgba(15,23,42,0.05)",marginBottom:20}}>
              {tabs.map(t=>(
                <button key={t} onClick={()=>setActiveTab(t)}
                  style={{flex:1,padding:"8px 0",borderRadius:10,fontSize:13,fontWeight:600,cursor:"pointer",border:"none",fontFamily:"inherit",
                    background:activeTab===t?"#16a34a":"transparent",color:activeTab===t?"#fff":"#64748b",transition:"all 0.2s"}}>
                  {t}
                </button>
              ))}
            </div>

            {activeTab==="Overview"&&(
              <div>
                <div style={{background:"linear-gradient(135deg,#064e3b,#065f46)",borderRadius:14,padding:"18px 22px",marginBottom:18}}>
                  <div style={{fontSize:11,fontWeight:700,color:"#4ade80",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:12}}>Property Highlights</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {p.highlights.map(h=>(
                      <div key={h} style={{display:"flex",alignItems:"center",gap:7,color:"#d1fae5",fontSize:13}}>
                        <div style={{width:5,height:5,borderRadius:"50%",background:"#4ade80",flexShrink:0}}/>{h}
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{background:"#fff",borderRadius:14,padding:"18px 22px",boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
                  <div style={{fontSize:11,fontWeight:700,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:14}}>About This Property</div>
                  {p.description.map((para,i)=>(
                    <p key={i} style={{color:"#475569",fontSize:14,lineHeight:1.85,marginBottom:i<p.description.length-1?12:0}}>{para}</p>
                  ))}
                </div>
              </div>
            )}

            {activeTab==="Amenities"&&(
              <div>{p.amenities.map(cat=>(
                <div key={cat.cat} style={{background:"#fff",borderRadius:14,padding:"18px 22px",marginBottom:12,boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
                    <div style={{width:32,height:32,borderRadius:8,background:"#dcfce7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:17}}>{cat.icon}</div>
                    <span style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>{cat.cat}</span>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {cat.items.map(item=>(
                      <div key={item} style={{display:"flex",alignItems:"center",gap:7,fontSize:13,color:"#475569"}}>
                        <svg width="13" height="13" fill="none" stroke="#16a34a" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>{item}
                      </div>
                    ))}
                  </div>
                </div>
              ))}</div>
            )}

            {activeTab==="Location"&&(
              <div style={{background:"#fff",borderRadius:14,overflow:"hidden",boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
                <div style={{height:240,background:"linear-gradient(135deg,#e8f5e9,#c8e6c9)",display:"flex",alignItems:"center",justifyContent:"center",position:"relative"}}>
                  <div style={{position:"absolute",inset:0,opacity:0.18,backgroundImage:"repeating-linear-gradient(0deg,#16a34a 0,#16a34a 1px,transparent 1px,transparent 36px),repeating-linear-gradient(90deg,#16a34a 0,#16a34a 1px,transparent 1px,transparent 36px)"}}/>
                  <div style={{textAlign:"center",zIndex:1}}>
                    <div style={{fontSize:40,marginBottom:6}}>📍</div>
                    <div style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:16,color:"#064e3b"}}>DHA Phase 6, Block D</div>
                    <div style={{fontSize:12,color:"#4b7a5f",marginTop:3}}>Lahore, Punjab</div>
                    <a href="https://maps.google.com/?q=DHA+Phase+6+Lahore" target="_blank" rel="noreferrer"
                      style={{display:"inline-block",marginTop:12,background:"#16a34a",color:"#fff",borderRadius:10,padding:"7px 20px",fontSize:12,fontWeight:600,textDecoration:"none"}}>
                      Open in Google Maps ↗
                    </a>
                  </div>
                </div>
                <div style={{padding:"16px 20px"}}>
                  <div style={{fontSize:11,fontWeight:700,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:12}}>Nearby Places</div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {p.nearby.map(n=>(
                      <div key={n.label} style={{display:"flex",alignItems:"center",gap:8,padding:"9px 12px",background:"#f8faf8",borderRadius:10}}>
                        <span style={{fontSize:18}}>{n.icon}</span>
                        <div>
                          <div style={{fontWeight:600,color:"#0f172a",fontSize:12}}>{n.label}</div>
                          <div style={{color:"#16a34a",fontSize:11,fontWeight:600}}>{n.dist}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab==="Similar"&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:14}}>
                {p.similar.map(s=>(
                  <div key={s.id} onClick={()=>{window.scrollTo(0,0);}} style={{background:"#fff",borderRadius:12,overflow:"hidden",cursor:"pointer",boxShadow:"0 2px 10px rgba(15,23,42,0.06)",transition:"all 0.2s"}}
                    onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-4px)";e.currentTarget.style.boxShadow="0 12px 28px rgba(15,23,42,0.12)";}}
                    onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 2px 10px rgba(15,23,42,0.06)";}}>
                    <div style={{height:130,overflow:"hidden"}}><img src={s.image} alt={s.title} style={{width:"100%",height:"100%",objectFit:"cover"}}/></div>
                    <div style={{padding:"10px 12px"}}>
                      <div style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:13,color:"#0f172a",marginBottom:3,lineHeight:1.3}}>{s.title}</div>
                      <div style={{fontSize:13,fontWeight:700,color:"#16a34a",marginBottom:4}}>{fmtPriceFull(s.price)}</div>
                      <div style={{fontSize:10,color:"#94a3b8",display:"flex",gap:8}}><span>🛏 {s.beds}</span><span>🚿 {s.baths}</span><span>📐 {s.marla}M</span></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AGENT SIDEBAR */}
          <div style={{position:"sticky",top:68}}>
            <div style={{background:"#fff",borderRadius:16,boxShadow:"0 4px 24px rgba(15,23,42,0.1)",overflow:"hidden",marginBottom:12}}>
              <div style={{background:"linear-gradient(135deg,#064e3b,#065f46)",padding:"16px 18px",display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:48,height:48,borderRadius:"50%",background:"#4ade80",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Playfair Display',serif",fontSize:17,fontWeight:800,color:"#064e3b",flexShrink:0}}>{p.agentFull.avatar}</div>
                <div style={{flex:1}}>
                  <div style={{fontWeight:700,fontSize:14,color:"#fff",marginBottom:1}}>{p.agentFull.name}</div>
                  <div style={{fontSize:11,color:"#86efac"}}>{p.agentFull.title}</div>
                  <div style={{fontSize:10,color:"#6ee7b7",marginTop:1}}>{p.agentFull.agency}</div>
                </div>
                <div style={{textAlign:"right"}}>
                  <div style={{color:"#fbbf24",fontSize:12,fontWeight:700}}>⭐ {p.agentFull.rating}</div>
                  <div style={{color:"#86efac",fontSize:10}}>{p.agentFull.deals} deals</div>
                </div>
              </div>
              <div style={{padding:"16px 18px"}}>
                {formSent?(
                  <div style={{textAlign:"center",padding:"20px 0"}}>
                    <div style={{fontSize:42,marginBottom:8}}>✅</div>
                    <div style={{fontFamily:"'Playfair Display',serif",fontSize:17,fontWeight:700,color:"#0f172a",marginBottom:6}}>Message Sent!</div>
                    <p style={{color:"#64748b",fontSize:12}}>{p.agentFull.name} will contact you within 24 hours.</p>
                    <button onClick={()=>setFormSent(false)} style={{marginTop:12,background:"transparent",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"6px 16px",fontSize:12,color:"#475569",cursor:"pointer",fontFamily:"inherit"}}>Send Another</button>
                  </div>
                ):(
                  <div>
                    <div style={{fontSize:12,fontWeight:700,color:"#0f172a",marginBottom:12,textAlign:"center"}}>Enquire About This Property</div>
                    {[["Full Name *","name","text","Your name"],["Phone *","phone","tel","03XX-XXXXXXX"],["Email","email","email","you@example.com"]].map(([l,k,t,ph])=>(
                      <div key={k} style={{marginBottom:10}}>
                        <div style={{fontSize:10,fontWeight:700,color:"#64748b",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>{l}</div>
                        <input type={t} value={form[k]} placeholder={ph} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))}
                          style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                          onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                      </div>
                    ))}
                    <div style={{display:"flex",gap:6,marginBottom:10}}>
                      {["Buy","Rent","Invest"].map(pu=>(
                        <button key={pu} onClick={()=>setForm(f=>({...f,purpose:pu}))}
                          style={{flex:1,padding:"7px 0",borderRadius:8,fontSize:11,fontWeight:600,cursor:"pointer",border:"1.5px solid",fontFamily:"inherit",
                            borderColor:form.purpose===pu?"#16a34a":"#e2e8f0",background:form.purpose===pu?"#dcfce7":"#fff",color:form.purpose===pu?"#14532d":"#64748b"}}>
                          {pu}
                        </button>
                      ))}
                    </div>
                    <textarea value={form.message} rows={2} onChange={e=>setForm(f=>({...f,message:e.target.value}))}
                      style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"8px 12px",fontSize:12,color:"#0f172a",outline:"none",resize:"none",boxSizing:"border-box",fontFamily:"inherit",marginBottom:10}}
                      onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                    <button onClick={submitForm} disabled={formLoading}
                      style={{width:"100%",background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:10,padding:"10px 0",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6,fontFamily:"inherit"}}>
                      {formLoading?<><span style={{width:14,height:14,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}}/>Sending…</>:"📩 Send Message"}
                    </button>
                    <div style={{display:"flex",gap:6,marginTop:8}}>
                      <a href={"tel:"+p.agentFull.phone} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:4,background:"#f0fdf4",border:"1.5px solid #bbf7d0",borderRadius:8,padding:"7px 0",fontSize:11,fontWeight:600,color:"#16a34a",textDecoration:"none"}}>📞 Call</a>
                      <a href={"https://wa.me/"+p.agentFull.whatsapp} target="_blank" rel="noreferrer" style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:4,background:"#f0fdf4",border:"1.5px solid #bbf7d0",borderRadius:8,padding:"7px 0",fontSize:11,fontWeight:600,color:"#16a34a",textDecoration:"none"}}>💬 WhatsApp</a>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {/* Quick details */}
            <div style={{background:"#fff",borderRadius:14,padding:"14px 16px",boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
              <div style={{fontSize:10,fontWeight:700,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Quick Details</div>
              {[["Property ID","GB-LHR-2024-1204"],["Listed On","15 Jan 2025"],["Purpose","For Sale"],["Type","House (Villa)"],["Plot Size",p.marla+" Marla"],["Status","Ready to Move"]].map(([k,v])=>(
                <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:"1px solid #f8fafc",fontSize:11}}>
                  <span style={{color:"#94a3b8"}}>{k}</span>
                  <span style={{fontWeight:600,color:"#0f172a"}}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// POST PROPERTY PAGE
// ═══════════════════════════════════════════════════════════
const POST_STEPS=["Property Info","Location","Details & Price","Photos","Review"];

function PostPropertyPage({ setPage }) {
  const [step,setStep]=useState(0);
  const [submitted,setSubmitted]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [photos,setPhotos]=useState([]);
  const fileRef=useRef();
  const [dragging,setDragging]=useState(false);
  const [form,setForm]=useState({purpose:"sale",propType:"",title:"",city:"",area:"",street:"",mapLink:"",beds:"",baths:"",floors:"1",garage:"0",size:"",sizeUnit:"Marla",price:"",priceUnit:"PKR",condition:"Ready",furnished:"Unfurnished",description:"",amenities:[],ownerName:"",ownerPhone:"",ownerEmail:"",agreeTerms:false});
  const set=(k,v)=>setForm(f=>({...f,[k]:v}));
  const toggleAmenity=a=>setForm(f=>({...f,amenities:f.amenities.includes(a)?f.amenities.filter(x=>x!==a):[...f.amenities,a]}));
  const isPlot=form.propType==="plot";

  function handleFiles(files){
    const arr=Array.from(files).filter(f=>f.type.startsWith("image/")).slice(0,10-photos.length);
    arr.forEach(f=>{
      const r=new FileReader();
      r.onload=e=>setPhotos(prev=>[...prev,{url:e.target.result, name:f.name, file:f}]);
      r.readAsDataURL(f);
    });
  }

  function handleSubmit(){
    setSubmitting(true);

    // Step 1: Upload all photos to Supabase Storage
    const realFiles = photos.filter(p => p.file); // only actual File objects
    const uploadPromises = realFiles.map(p => db.uploadPhoto(p.file));

    Promise.allSettled(uploadPromises).then(results => {
      // Get uploaded URLs (filter out failed ones)
      const uploadedUrls = results
        .filter(r => r.status === "fulfilled" && r.value)
        .map(r => r.value);

      // Step 2: Save property with real image URLs
      const payload = {
        title:       form.title,
        type:        form.purpose,
        category:    form.propType,
        price:       Number(form.price)||0,
        city:        form.city,
        area:        form.area,
        beds:        Number(form.beds)||null,
        baths:       Number(form.baths)||null,
        marla:       form.sizeUnit==="Marla" ? Number(form.size)||null : null,
        sqft:        form.sizeUnit==="Sqft"  ? Number(form.size)||null : null,
        description: form.description,
        phone:       form.ownerPhone,
        image_url:   uploadedUrls[0] || photos[0]?.preview || null,  // first real URL
        verified:    false,
        status:      "pending",
      };

      db.insertProperty(payload)
        .then(()=>{ setSubmitting(false); setSubmitted(true); })
        .catch(()=>{ setSubmitting(false); setSubmitted(true); });
    });
  }

  const refId=useState(()=>"GB-"+Math.floor(Math.random()*90000+10000))[0];

  if(submitted)return(
    <div style={{minHeight:"calc(100vh - 58px)",paddingTop:58,background:"linear-gradient(135deg,#064e3b,#065f46,#0f172a)",display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:"#fff",borderRadius:24,padding:"48px 40px",textAlign:"center",maxWidth:460,width:"100%",boxShadow:"0 40px 80px rgba(0,0,0,0.4)"}}>
        <div style={{width:72,height:72,borderRadius:"50%",background:"#dcfce7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:36,margin:"0 auto 16px"}}>🎉</div>
        <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#0f172a",marginBottom:10}}>Listing Submitted!</h2>
        <p style={{color:"#64748b",fontSize:13,lineHeight:1.7,marginBottom:22}}>Your property <strong style={{color:"#0f172a"}}>{form.title||"listing"}</strong> has been submitted for review. Our team will publish it within <strong style={{color:"#16a34a"}}>24–48 hours</strong>.</p>
        <div style={{background:"#f0fdf4",borderRadius:12,padding:"14px 18px",marginBottom:22,textAlign:"left"}}>
          {[["Reference ID",refId],["City",form.city||"—"],["Type",PROP_TYPES.find(p=>p.value===form.propType)?.label||"—"],["Status","Under Review"]].map(([k,v])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"5px 0",borderBottom:"1px solid #dcfce7"}}><span style={{color:"#64748b"}}>{k}</span><span style={{fontWeight:700,color:"#0f172a"}}>{v}</span></div>
          ))}
        </div>
        <div style={{display:"flex",gap:10}}>
          <button onClick={()=>setPage("home")} style={{flex:1,background:"#f1f5f1",color:"#475569",border:"none",borderRadius:12,padding:"11px 0",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Go to Home</button>
          <button onClick={()=>{setSubmitted(false);setStep(0);setPhotos([]);setForm({purpose:"sale",propType:"",title:"",city:"",area:"",street:"",mapLink:"",beds:"",baths:"",floors:"1",garage:"0",size:"",sizeUnit:"Marla",price:"",priceUnit:"PKR",condition:"Ready",furnished:"Unfurnished",description:"",amenities:[],ownerName:"",ownerPhone:"",ownerEmail:"",agreeTerms:false});}}
            style={{flex:1,background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"11px 0",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
            + List Another
          </button>
        </div>
      </div>
    </div>
  );

  const FI=({label,k,type,ph,style:s})=>{
    const[foc,setFoc]=useState(false);
    return(<div style={{marginBottom:14,...s}}>
      <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>{label}</div>
      <input type={type||"text"} value={form[k]} placeholder={ph||""} onChange={e=>set(k,e.target.value)}
        onFocus={()=>setFoc(true)} onBlur={()=>setFoc(false)}
        style={{width:"100%",border:"1.5px solid "+(foc?"#16a34a":"#e2e8f0"),borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}/>
    </div>);
  };

  const SE=({label,k,children})=>{
    const[foc,setFoc]=useState(false);
    return(<div style={{marginBottom:14}}>
      <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>{label}</div>
      <select value={form[k]} onChange={e=>set(k,e.target.value)} onFocus={()=>setFoc(true)} onBlur={()=>setFoc(false)}
        style={{width:"100%",border:"1.5px solid "+(foc?"#16a34a":"#e2e8f0"),borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit",background:"#fff",cursor:"pointer",appearance:"none"}}>
        {children}
      </select>
    </div>);
  };

  return(
    <div style={{fontFamily:"'Jost',sans-serif",background:"#f2f6f2",minHeight:"calc(100vh - 58px)",paddingTop:58}}>
      <div style={{background:"linear-gradient(135deg,#064e3b,#065f46)",padding:"26px 40px 22px"}}>
        <div style={{maxWidth:820,margin:"0 auto"}}>
          <div style={{color:"#4ade80",fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:6}}>🏠 Free for 30 Days</div>
          <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#fff",marginBottom:2}}>Post a Property</h1>
          <p style={{color:"#86efac",fontSize:13}}>Reach thousands of buyers and renters across Pakistan</p>
        </div>
      </div>

      <div style={{maxWidth:820,margin:"28px auto",padding:"0 20px 56px"}}>
        <div style={{background:"#fff",borderRadius:20,boxShadow:"0 4px 28px rgba(15,23,42,0.08)",padding:"32px 36px"}}>
          {/* Step bar */}
          <div style={{display:"flex",alignItems:"center",marginBottom:32}}>
            {POST_STEPS.map((s,i)=>{
              const done=i<step,active=i===step,last=i===POST_STEPS.length-1;
              return(<div key={s} style={{display:"flex",alignItems:"center",flex:last?0:1}}>
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,flexShrink:0}}>
                  <div style={{width:34,height:34,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:700,
                    background:done?"#16a34a":active?"#fff":"#f1f5f1",
                    border:active?"2.5px solid #16a34a":done?"none":"2px solid #e2e8f0",
                    color:done?"#fff":active?"#16a34a":"#94a3b8",
                    boxShadow:active?"0 0 0 4px rgba(22,163,74,0.15)":"none"}}>
                    {done?"✓":i+1}
                  </div>
                  <span style={{fontSize:9,fontWeight:active?700:500,color:active?"#16a34a":done?"#0f172a":"#94a3b8",whiteSpace:"nowrap"}}>{s}</span>
                </div>
                {!last&&<div style={{flex:1,height:2,margin:"0 6px",marginBottom:16,background:done?"#16a34a":"#e2e8f0",transition:"background 0.4s"}}/>}
              </div>);
            })}
          </div>

          {/* STEP 0 */}
          {step===0&&(<div>
            <StepH icon="🏷️" title="Purpose & Property Type"/>
            <div style={{marginBottom:16}}>
              <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>I want to</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                {[{value:"sale",label:"For Sale",icon:"🏷️",sub:"One-time sale"},{value:"rent",label:"For Rent",icon:"🔑",sub:"Monthly rental"}].map(pu=>(
                  <button key={pu.value} onClick={()=>set("purpose",pu.value)}
                    style={{padding:"14px 16px",borderRadius:12,border:"2px solid",borderColor:form.purpose===pu.value?"#16a34a":"#e2e8f0",background:form.purpose===pu.value?"#f0fdf4":"#fafafa",cursor:"pointer",display:"flex",alignItems:"center",gap:10,fontFamily:"inherit"}}>
                    <span style={{fontSize:22}}>{pu.icon}</span>
                    <div style={{textAlign:"left"}}>
                      <div style={{fontWeight:700,fontSize:13,color:form.purpose===pu.value?"#14532d":"#0f172a"}}>{pu.label}</div>
                      <div style={{fontSize:11,color:"#94a3b8"}}>{pu.sub}</div>
                    </div>
                    {form.purpose===pu.value&&<div style={{marginLeft:"auto",width:18,height:18,borderRadius:"50%",background:"#16a34a",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:10}}>✓</div>}
                  </button>
                ))}
              </div>
            </div>
            <div style={{marginBottom:16}}>
              <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Property Type</div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
                {PROP_TYPES.map(pt=>(
                  <button key={pt.value} onClick={()=>set("propType",pt.value)}
                    style={{padding:"12px 8px",borderRadius:10,border:"2px solid",borderColor:form.propType===pt.value?"#16a34a":"#e2e8f0",background:form.propType===pt.value?"#f0fdf4":"#fafafa",cursor:"pointer",textAlign:"center",fontFamily:"inherit"}}>
                    <div style={{fontSize:22,marginBottom:4}}>{pt.icon}</div>
                    <div style={{fontSize:12,fontWeight:600,color:form.propType===pt.value?"#14532d":"#475569"}}>{pt.label}</div>
                  </button>
                ))}
              </div>
            </div>
            <FI label="Listing Title *" k="title" ph="e.g. 10-Marla Corner House in DHA Phase 6"/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
              <FI label="Contact Name *" k="ownerName" ph="Your full name"/>
              <FI label="Phone Number *" k="ownerPhone" type="tel" ph="03XX-XXXXXXX"/>
            </div>
            <FI label="Email Address" k="ownerEmail" type="email" ph="you@example.com"/>
          </div>)}

          {/* STEP 1 */}
          {step===1&&(<div>
            <StepH icon="📍" title="Location Details"/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
              <SE label="City *" k="city">
                <option value="">Select City</option>
                {CITIES_LIST.map(c=><option key={c}>{c}</option>)}
              </SE>
              <SE label="Area / Society *" k="area">
                <option value="">Select Area</option>
                {(AREAS_MAP[form.city]||[]).map(a=><option key={a}>{a}</option>)}
                <option value="other">Other</option>
              </SE>
            </div>
            {form.area==="other"&&<FI label="Custom Area Name" k="customArea" ph="Type your area name"/>}
            <FI label="Street / Block / Sector" k="street" ph="e.g. Block D, Street 14"/>
            <FI label="Google Maps Link" k="mapLink" ph="Paste Google Maps link (optional)"/>
            <div style={{borderRadius:14,overflow:"hidden",height:160,background:"linear-gradient(135deg,#e8f5e9,#c8e6c9)",display:"flex",alignItems:"center",justifyContent:"center",border:"1.5px dashed #bbf7d0",position:"relative"}}>
              <div style={{position:"absolute",inset:0,opacity:0.15,backgroundImage:"repeating-linear-gradient(0deg,#16a34a 0,#16a34a 1px,transparent 1px,transparent 28px),repeating-linear-gradient(90deg,#16a34a 0,#16a34a 1px,transparent 1px,transparent 28px)"}}/>
              <div style={{textAlign:"center",zIndex:1}}>
                <div style={{fontSize:30,marginBottom:4}}>🗺️</div>
                <div style={{fontSize:13,color:"#4b7a5f",fontWeight:600}}>{form.city&&form.area?`${form.area}, ${form.city}`:"Map preview"}</div>
              </div>
            </div>
          </div>)}

          {/* STEP 2 */}
          {step===2&&(<div>
            <StepH icon="📋" title="Details & Pricing"/>
            {!isPlot&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                <SE label="Bedrooms *" k="beds"><option value="">Select</option>{["Studio","1","2","3","4","5","6","7+"].map(b=><option key={b}>{b}</option>)}</SE>
                <SE label="Bathrooms *" k="baths"><option value="">Select</option>{["1","2","3","4","5","6+"].map(b=><option key={b}>{b}</option>)}</SE>
              </div>
            )}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
              <div style={{marginBottom:14}}>
                <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>Size *</div>
                <div style={{display:"flex",gap:6}}>
                  <input type="number" value={form.size} placeholder="e.g. 10" onChange={e=>set("size",e.target.value)}
                    style={{flex:1,border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",fontFamily:"inherit"}}
                    onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                  <select value={form.sizeUnit} onChange={e=>set("sizeUnit",e.target.value)}
                    style={{width:90,border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 8px",fontSize:12,color:"#0f172a",outline:"none",fontFamily:"inherit",background:"#fff",appearance:"none",cursor:"pointer"}}>
                    {["Marla","Kanal","Sq Ft","Sq Yd"].map(u=><option key={u}>{u}</option>)}
                  </select>
                </div>
              </div>
              {!isPlot&&<SE label="Floors" k="floors">{["1","2","3","4","5+"].map(f=><option key={f}>{f}</option>)}</SE>}
            </div>
            {!isPlot&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
                <SE label="Garage / Parking" k="garage">{["0","1","2","3","4+"].map(g=><option key={g}>{g} {g==="0"?"(None)":"car(s)"}</option>)}</SE>
                <SE label="Furnished Status" k="furnished">{["Unfurnished","Semi-Furnished","Fully Furnished"].map(f=><option key={f}>{f}</option>)}</SE>
              </div>
            )}
            <div style={{marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Property Condition</div>
              <div style={{display:"flex",gap:8}}>
                {["Ready","Under Construction","Renovation Needed"].map(c=>(
                  <button key={c} onClick={()=>set("condition",c)}
                    style={{flex:1,padding:"9px 0",borderRadius:10,fontSize:12,fontWeight:600,cursor:"pointer",border:"1.5px solid",fontFamily:"inherit",
                      borderColor:form.condition===c?"#16a34a":"#e2e8f0",background:form.condition===c?"#dcfce7":"#fafafa",color:form.condition===c?"#14532d":"#64748b"}}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div style={{marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>Asking Price *</div>
              <div style={{display:"flex",gap:8}}>
                <div style={{flex:1}}>
                  <input type="number" value={form.price} placeholder={form.purpose==="sale"?"e.g. 45000000":"e.g. 55000"} onChange={e=>set("price",e.target.value)}
                    style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                    onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                  {form.price&&<div style={{marginTop:5,fontSize:11,color:"#16a34a",fontWeight:600}}>= PKR {fmtPriceShort(form.price)}</div>}
                </div>
                <select value={form.priceUnit} onChange={e=>set("priceUnit",e.target.value)}
                  style={{width:120,border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 10px",fontSize:12,color:"#0f172a",outline:"none",fontFamily:"inherit",background:"#fff",appearance:"none",cursor:"pointer"}}>
                  <option>PKR</option><option>PKR/month</option>
                </select>
              </div>
            </div>
            <div style={{marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>Description</div>
              <textarea value={form.description} rows={4} placeholder="Describe your property…" onChange={e=>set("description",e.target.value)}
                style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",resize:"vertical",boxSizing:"border-box",fontFamily:"inherit"}}
                onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
            </div>
            <div>
              <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Amenities</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}}>
                {AMENITY_LIST.map(a=>{
                  const checked=form.amenities.includes(a);
                  return(<button key={a} onClick={()=>toggleAmenity(a)}
                    style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",borderRadius:9,border:"1.5px solid",fontFamily:"inherit",
                      borderColor:checked?"#16a34a":"#e2e8f0",background:checked?"#f0fdf4":"#fafafa",cursor:"pointer",textAlign:"left"}}>
                    <div style={{width:16,height:16,borderRadius:4,flexShrink:0,border:"2px solid "+(checked?"#16a34a":"#cbd5e1"),background:checked?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center"}}>
                      {checked&&<svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>}
                    </div>
                    <span style={{fontSize:11,fontWeight:500,color:checked?"#14532d":"#475569"}}>{a}</span>
                  </button>);
                })}
              </div>
            </div>
          </div>)}

          {/* STEP 3 */}
          {step===3&&(<div>
            <StepH icon="📷" title="Property Photos"/>
            <p style={{color:"#64748b",fontSize:13,marginBottom:18}}>High-quality photos get <strong style={{color:"#16a34a"}}>5× more enquiries</strong>. Add up to 10 photos.</p>
            <div onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)}
              onDrop={e=>{e.preventDefault();setDragging(false);handleFiles(e.dataTransfer.files);}}
              onClick={()=>fileRef.current.click()}
              style={{border:"2px dashed "+(dragging?"#16a34a":"#d1fae5"),borderRadius:14,padding:"32px 20px",textAlign:"center",background:dragging?"#f0fdf4":"#f8faf8",cursor:"pointer",transition:"all 0.2s",marginBottom:14}}>
              <div style={{fontSize:36,marginBottom:8}}>📸</div>
              <div style={{fontWeight:700,color:"#0f172a",fontSize:13,marginBottom:4}}>Drag & drop photos here</div>
              <div style={{color:"#64748b",fontSize:12,marginBottom:12}}>or click to browse · JPG, PNG · Max 10 photos</div>
              <div style={{display:"inline-block",background:"#16a34a",color:"#fff",borderRadius:10,padding:"8px 22px",fontSize:13,fontWeight:600}}>Choose Photos</div>
              <input ref={fileRef} type="file" multiple accept="image/*" style={{display:"none"}} onChange={e=>handleFiles(e.target.files)}/>
            </div>
            {photos.length>0&&(
              <div>
                <div style={{fontSize:11,color:"#475569",marginBottom:8,fontWeight:600}}>{photos.length} photo(s) · First is cover</div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
                  {photos.map((ph,i)=>(
                    <div key={i} style={{position:"relative",borderRadius:10,overflow:"hidden",aspectRatio:"1",border:i===0?"2.5px solid #16a34a":"2px solid #e2e8f0"}}>
                      <img src={ph.url} alt="" style={{width:"100%",height:"100%",objectFit:"cover"}}/>
                      {i===0&&<div style={{position:"absolute",top:5,left:5,background:"#16a34a",color:"#fff",fontSize:8,fontWeight:700,borderRadius:4,padding:"2px 6px"}}>COVER</div>}
                      <button onClick={()=>setPhotos(prev=>prev.filter((_,j)=>j!==i))}
                        style={{position:"absolute",top:5,right:5,width:20,height:20,borderRadius:"50%",background:"rgba(0,0,0,0.6)",border:"none",color:"#fff",fontSize:11,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {photos.length===0&&<div style={{background:"#fefce8",borderRadius:10,padding:"10px 14px",fontSize:12,color:"#854d0e",border:"1px solid #fde68a",marginTop:12}}>⚠️ Listings without photos get 80% fewer views.</div>}
          </div>)}

          {/* STEP 4 */}
          {step===4&&(<div>
            <StepH icon="✅" title="Review & Submit"/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:14}}>
              <div style={{background:"#f8faf8",borderRadius:14,padding:"16px 18px"}}>
                <div style={{fontSize:10,fontWeight:700,color:"#16a34a",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Property Info</div>
                {[["Title",form.title],["Purpose",form.purpose==="sale"?"For Sale":"For Rent"],["Type",PROP_TYPES.find(p=>p.value===form.propType)?.label],["Condition",form.condition]].map(([k,v])=>v&&(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"6px 0",borderBottom:"1px solid #f1f5f9"}}><span style={{color:"#94a3b8"}}>{k}</span><span style={{fontWeight:600,color:"#0f172a",textAlign:"right",maxWidth:160,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{v}</span></div>
                ))}
              </div>
              <div style={{background:"#f8faf8",borderRadius:14,padding:"16px 18px"}}>
                <div style={{fontSize:10,fontWeight:700,color:"#16a34a",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Location & Price</div>
                {[["City",form.city],["Area",form.area==="other"?form.customArea:form.area],["Size",form.size?`${form.size} ${form.sizeUnit}`:null],["Price",form.price?`PKR ${fmtPriceShort(form.price)}${form.priceUnit==="PKR/month"?"/mo":""}`:null]].map(([k,v])=>v&&(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"6px 0",borderBottom:"1px solid #f1f5f9"}}><span style={{color:"#94a3b8"}}>{k}</span><span style={{fontWeight:600,color:"#0f172a"}}>{v}</span></div>
                ))}
              </div>
            </div>
            {form.amenities.length>0&&(
              <div style={{background:"#f8faf8",borderRadius:14,padding:"14px 18px",marginBottom:14}}>
                <div style={{fontSize:10,fontWeight:700,color:"#16a34a",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Amenities ({form.amenities.length})</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{form.amenities.map(a=><span key={a} style={{background:"#dcfce7",color:"#14532d",fontSize:10,fontWeight:600,borderRadius:100,padding:"3px 10px"}}>✓ {a}</span>)}</div>
              </div>
            )}
            <div style={{background:"#f8faf8",borderRadius:14,padding:"14px 18px",marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:700,color:"#16a34a",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Photos ({photos.length})</div>
              {photos.length>0?<div style={{display:"flex",gap:7,overflowX:"auto"}}>{photos.map((ph,i)=><img key={i} src={ph.url} alt="" style={{width:60,height:60,borderRadius:8,objectFit:"cover",border:i===0?"2px solid #16a34a":"2px solid #e2e8f0",flexShrink:0}}/>)}</div>:<span style={{fontSize:12,color:"#94a3b8"}}>No photos</span>}
            </div>
            <div style={{background:"linear-gradient(135deg,#064e3b,#065f46)",borderRadius:14,padding:"14px 18px",marginBottom:18}}>
              <div style={{fontSize:10,fontWeight:700,color:"#4ade80",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Contact Info</div>
              <div style={{display:"flex",gap:20,flexWrap:"wrap"}}>
                {[["Name",form.ownerName],["Phone",form.ownerPhone],["Email",form.ownerEmail||"—"]].map(([l,v])=>(
                  <div key={l}><div style={{fontSize:9,color:"#6ee7b7",marginBottom:2}}>{l}</div><div style={{fontSize:13,fontWeight:600,color:"#fff"}}>{v||"—"}</div></div>
                ))}
              </div>
            </div>
            <label style={{display:"flex",alignItems:"flex-start",gap:10,cursor:"pointer",marginBottom:20}}>
              <div onClick={()=>set("agreeTerms",!form.agreeTerms)}
                style={{width:18,height:18,borderRadius:5,flexShrink:0,marginTop:1,border:"2px solid "+(form.agreeTerms?"#16a34a":"#cbd5e1"),background:form.agreeTerms?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer"}}>
                {form.agreeTerms&&<svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>}
              </div>
              <span style={{fontSize:12,color:"#475569",lineHeight:1.6}}>I confirm this listing is accurate and agree to Aashiana's <a href="#" style={{color:"#16a34a",fontWeight:600}}>Terms of Service</a> and <a href="#" style={{color:"#16a34a",fontWeight:600}}>Privacy Policy</a>.</span>
            </label>
          </div>)}

          {/* NAV */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:28,paddingTop:22,borderTop:"1px solid #f1f5f9"}}>
            <button onClick={()=>step>0&&setStep(s=>s-1)} disabled={step===0}
              style={{padding:"10px 24px",borderRadius:12,border:"1.5px solid #e2e8f0",background:"#fff",color:step===0?"#d1d5db":"#475569",fontSize:13,fontWeight:600,cursor:step===0?"not-allowed":"pointer",fontFamily:"inherit"}}>
              ← Previous
            </button>
            {step<4?(
              <button onClick={()=>setStep(s=>s+1)}
                style={{padding:"10px 28px",borderRadius:12,background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                Continue →
              </button>
            ):(
              <button onClick={handleSubmit} disabled={!form.agreeTerms||submitting}
                style={{padding:"10px 28px",borderRadius:12,background:form.agreeTerms?"linear-gradient(135deg,#16a34a,#15803d)":"#e2e8f0",color:form.agreeTerms?"#fff":"#94a3b8",border:"none",fontSize:13,fontWeight:700,cursor:form.agreeTerms?"pointer":"not-allowed",display:"flex",alignItems:"center",gap:6,fontFamily:"inherit"}}>
                {submitting?<><span style={{width:14,height:14,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}}/>Submitting…</>:"🚀 Submit Listing"}
              </button>
            )}
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"center",gap:24,marginTop:18}}>
          {["🔒 Secure & Private","✅ Free for 30 Days","📞 24/7 Support"].map(b=><div key={b} style={{fontSize:11,color:"#64748b"}}>{b}</div>)}
        </div>
      </div>
    </div>
  );
}

function StepH({icon,title}){
  return(
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:24}}>
      <div style={{width:38,height:38,borderRadius:10,background:"#dcfce7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18}}>{icon}</div>
      <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:19,fontWeight:800,color:"#0f172a"}}>{title}</h2>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// AGENTS DATA
// ═══════════════════════════════════════════════════════════
const AGENTS = [
  { id:1,  name:"Ahmed Raza",       title:"Senior Property Consultant", agency:"Prime Estates Lahore",     city:"Lahore",     area:"DHA / Bahria",        avatar:"AR", avatarBg:"#16a34a", phone:"0300-1234567", whatsapp:"923001234567", email:"ahmed@primeestates.pk",   rating:4.9, reviews:87,  deals:142, exp:9,  specialization:["Residential","Luxury Villas"],    languages:["Urdu","English","Punjabi"], verified:true,  bio:"Ahmed is one of Lahore's most trusted consultants with a decade of experience in DHA and Bahria Town transactions. He specialises in luxury villas and investment plots.", listings:[1,7] },
  { id:2,  name:"Sana Malik",        title:"Property Investment Advisor",  agency:"Islamabad Realty Co.",     city:"Islamabad",  area:"F-Sectors / Bahria",  avatar:"SM", avatarBg:"#7c3aed", phone:"0321-9876543", whatsapp:"923219876543", email:"sana@isbrealty.pk",      rating:4.8, reviews:64,  deals:98,  exp:7,  specialization:["Investment","Farmhouses","Plots"],language:["Urdu","English"],          verified:true,  bio:"Sana helps clients navigate the fast-moving Islamabad property market. She has closed deals worth over PKR 2 billion and is known for her market insights and honest counsel.", listings:[2,6,11] },
  { id:3,  name:"Tariq Hussain",     title:"Rental & Resale Specialist",   agency:"Karachi Property Hub",     city:"Karachi",    area:"Gulshan / PECHS",     avatar:"TH", avatarBg:"#0369a1", phone:"0333-5556677", whatsapp:"923335556677", email:"tariq@kproperty.pk",     rating:4.7, reviews:110, deals:203, exp:12, specialization:["Rentals","Apartments"],          languages:["Urdu","English","Sindhi"],  verified:true,  bio:"With 12 years in Karachi's rental market, Tariq is the go-to consultant for PECHS, Gulshan-e-Iqbal, and the city's fast-growing apartment sector.", listings:[3,10] },
  { id:4,  name:"Usman Khan",        title:"Commercial Property Expert",   agency:"Capital Commercial Realty", city:"Islamabad",  area:"Blue Area / F-7",     avatar:"UK", avatarBg:"#b45309", phone:"0345-1122334", whatsapp:"923451122334", email:"usman@capitalrealty.pk", rating:4.6, reviews:42,  deals:67,  exp:8,  specialization:["Commercial","Offices","Shops"],  languages:["Urdu","English"],          verified:true,  bio:"Usman is Islamabad's leading commercial property consultant, with an unmatched portfolio of office spaces, retail units, and corporate hubs.", listings:[4,8] },
  { id:5,  name:"Ayesha Siddiqui",   title:"Residential Sales Consultant", agency:"CliffView Properties",     city:"Karachi",    area:"Clifton / DHA",       avatar:"AS", avatarBg:"#be185d", phone:"0311-7778899", whatsapp:"923117778899", email:"ayesha@cliffview.pk",    rating:4.8, reviews:55,  deals:84,  exp:6,  specialization:["Apartments","Studios"],           languages:["Urdu","English"],          verified:true,  bio:"Ayesha specialises in Clifton and DHA Karachi's upscale apartment market. Her attention to detail and warm service have earned her a loyal client base.", listings:[5,10] },
  { id:6,  name:"Bilal Chaudhry",    title:"Plot & Land Specialist",       agency:"Islamabad Plot Experts",   city:"Islamabad",  area:"Gulberg / I-Sectors", avatar:"BC", avatarBg:"#0f766e", phone:"0300-4445566", whatsapp:"923004445566", email:"bilal@plotexperts.pk",   rating:4.7, reviews:73,  deals:119, exp:10, specialization:["Plots","Land"],                  languages:["Urdu","English","Punjabi"], verified:true,  bio:"Bilal has facilitated over 100 plot transactions in Islamabad's premium sectors. From Gulberg Greens to I-8, he knows every boundary stone.", listings:[6,11] },
  { id:7,  name:"Nadia Qureshi",     title:"Residential Sales Specialist", agency:"Lahore Dream Homes",       city:"Lahore",     area:"Model Town / Johar",  avatar:"NQ", avatarBg:"#c2410c", phone:"0323-2233445", whatsapp:"923232233445", email:"nadia@dreamhomes.pk",    rating:4.5, reviews:38,  deals:56,  exp:5,  specialization:["Houses","Family Homes"],          languages:["Urdu","English","Punjabi"], verified:false, bio:"Nadia helps families find their perfect home in Lahore's established residential societies, focusing on value-for-money deals in Model Town and Johar Town.", listings:[7,12] },
  { id:8,  name:"Kamran Ali",        title:"Commercial Leasing Agent",     agency:"Rawalpindi Business Prop.", city:"Rawalpindi", area:"Saddar / Westridge",  avatar:"KA", avatarBg:"#4338ca", phone:"0301-6677889", whatsapp:"923016677889", email:"kamran@rbproperty.pk",   rating:4.4, reviews:29,  deals:44,  exp:6,  specialization:["Commercial","Offices"],          languages:["Urdu","English"],          verified:false, bio:"Kamran specialises in commercial leasing across Rawalpindi, including Saddar's thriving business district and corporate office spaces.", listings:[8] },
  { id:9,  name:"Zara Khan",         title:"Luxury Property Consultant",   agency:"Peshawar Elite Estates",   city:"Peshawar",   area:"Hayatabad / Cantt",   avatar:"ZK", avatarBg:"#0891b2", phone:"0342-3344556", whatsapp:"923423344556", email:"zara@eliteestates.pk",   rating:4.6, reviews:31,  deals:49,  exp:7,  specialization:["Luxury","Bungalows"],            languages:["Urdu","English","Pashto"],  verified:true,  bio:"Zara is Peshawar's premier luxury property consultant, connecting discerning buyers with the finest bungalows and villas in Hayatabad and Cantonment.", listings:[9] },
  { id:10, name:"Farhan Shah",       title:"Rental Specialist",            agency:"Karachi Rentals Pro",      city:"Karachi",    area:"Bahria / North Nazim", avatar:"FS", avatarBg:"#15803d", phone:"0312-5544332", whatsapp:"923125544332", email:"farhan@krentals.pk",     rating:4.5, reviews:48,  deals:77,  exp:5,  specialization:["Rentals","Apartments"],          languages:["Urdu","English","Sindhi"],  verified:true,  bio:"Farhan helps tenants find well-maintained rental apartments across Karachi's most sought-after areas at competitive prices.", listings:[10,3] },
  { id:11, name:"Rehan Mirza",       title:"Property & Investment Advisor",agency:"Islamabad Prime Deals",    city:"Islamabad",  area:"G-Sectors / I-Sectors",avatar:"RM", avatarBg:"#9333ea", phone:"0333-1122334", whatsapp:"923331122334", email:"rehan@primedeals.pk",    rating:4.3, reviews:22,  deals:35,  exp:4,  specialization:["Plots","Investment"],            languages:["Urdu","English"],          verified:false, bio:"Rehan is an emerging advisor in Islamabad's residential plot market, offering fresh market analysis and competitive deal-making for first-time investors.", listings:[11,6] },
  { id:12, name:"Samina Akhtar",     title:"Family Homes Expert",          agency:"Lahore Family Properties", city:"Lahore",     area:"Johar Town / Valencia",avatar:"SA", avatarBg:"#db2777", phone:"0300-8877665", whatsapp:"923008877665", email:"samina@familyprop.pk",   rating:4.7, reviews:61,  deals:93,  exp:8,  specialization:["Residential","Rental"],          languages:["Urdu","English","Punjabi"], verified:true,  bio:"Samina has helped hundreds of Lahore families find safe, affordable homes in Johar Town and Valencia. She is known for her patient, family-first approach.", listings:[12,7] },
];

const CITIES_FILTER = ["All Cities","Lahore","Karachi","Islamabad","Rawalpindi","Peshawar"];
const SPEC_FILTER   = ["All","Residential","Commercial","Plots","Rentals","Luxury","Investment"];

// ═══════════════════════════════════════════════════════════
// AGENTS DIRECTORY PAGE
// ═══════════════════════════════════════════════════════════
function AgentsPage({ setPage, setAgentId }) {
  const [search,    setSearch]    = useState("");
  const [cityF,     setCityF]     = useState("All Cities");
  const [specF,     setSpecF]     = useState("All");
  const [verOnly,   setVerOnly]   = useState(false);
  const [sortBy,    setSortBy]    = useState("Top Rated");
  const [heroLoad,  setHeroLoad]  = useState(false);
  const [showReg,   setShowReg]   = useState(false);

  useEffect(()=>{ setTimeout(()=>setHeroLoad(true),80); },[]);

  const filtered = useMemo(()=>{
    let r = AGENTS.filter(a=>{
      if(cityF!=="All Cities" && a.city!==cityF) return false;
      if(specF!=="All" && !a.specialization.some(s=>s.toLowerCase().includes(specF.toLowerCase()))) return false;
      if(verOnly && !a.verified) return false;
      if(search && !a.name.toLowerCase().includes(search.toLowerCase()) &&
         !a.agency.toLowerCase().includes(search.toLowerCase()) &&
         !a.city.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
    if(sortBy==="Top Rated")      r.sort((a,b)=>b.rating-a.rating);
    if(sortBy==="Most Deals")     r.sort((a,b)=>b.deals-a.deals);
    if(sortBy==="Most Experienced") r.sort((a,b)=>b.exp-a.exp);
    return r;
  },[search,cityF,specF,verOnly,sortBy]);

  function Stars({ n }) {
    return <span style={{color:"#f59e0b",fontSize:13,letterSpacing:1}}>{"★".repeat(Math.round(n))}{"☆".repeat(5-Math.round(n))}</span>;
  }

  return (
    <div style={{background:"#f4f3f0",minHeight:"100vh",paddingTop:58}}>
      {/* HERO */}
      <div style={{background:"linear-gradient(135deg,#0a1628 0%,#0f2d4a 50%,#0a1e34 100%)",padding:"52px 40px 48px",position:"relative",overflow:"hidden"}}>
        {/* Decorative dots grid */}
        <div style={{position:"absolute",inset:0,opacity:0.07,backgroundImage:"radial-gradient(circle,#60a5fa 1px,transparent 1px)",backgroundSize:"28px 28px"}}/>
        {/* Glow orbs */}
        <div style={{position:"absolute",top:-60,right:"15%",width:320,height:320,borderRadius:"50%",background:"radial-gradient(circle,rgba(22,163,74,0.18),transparent 70%)",opacity:heroLoad?1:0,transition:"opacity 1s ease 0.3s"}}/>
        <div style={{position:"absolute",bottom:-80,left:"10%",width:260,height:260,borderRadius:"50%",background:"radial-gradient(circle,rgba(96,165,250,0.12),transparent 70%)",opacity:heroLoad?1:0,transition:"opacity 1s ease 0.5s"}}/>
        <div style={{maxWidth:1160,margin:"0 auto",position:"relative",zIndex:1}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:24}}>
            <div>
              <div style={{display:"inline-flex",alignItems:"center",gap:8,background:"rgba(22,163,74,0.18)",border:"1px solid rgba(22,163,74,0.4)",borderRadius:100,padding:"5px 16px",marginBottom:16}}>
                <div style={{width:7,height:7,borderRadius:"50%",background:"#4ade80",animation:"pulse 2s infinite"}}/>
                <span style={{fontSize:11,fontWeight:700,color:"#4ade80",letterSpacing:"0.1em",textTransform:"uppercase"}}>Verified Network</span>
              </div>
              <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:"clamp(28px,4vw,46px)",fontWeight:800,color:"#fff",lineHeight:1.15,marginBottom:12,letterSpacing:"-0.5px"}}>
                Find a Trusted<br/><span style={{color:"#4ade80"}}>Property Agent</span>
              </h1>
              <p style={{color:"rgba(255,255,255,0.6)",fontSize:15,maxWidth:460,lineHeight:1.7}}>
                Connect with Pakistan's top-rated real estate consultants across Lahore, Karachi, Islamabad and beyond.
              </p>
            </div>
            {/* Stats strip */}
            <div style={{display:"flex",gap:0,background:"rgba(255,255,255,0.06)",borderRadius:18,overflow:"hidden",border:"1px solid rgba(255,255,255,0.1)"}}>
              {[{v:"4,200+",l:"Verified Agents"},{v:"38K+",l:"Properties"},{v:"95K+",l:"Happy Clients"},{v:"120+",l:"Cities"}].map((s,i,arr)=>(
                <div key={s.l} style={{padding:"20px 28px",textAlign:"center",borderRight:i<arr.length-1?"1px solid rgba(255,255,255,0.08)":"none"}}>
                  <div style={{fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:800,color:"#4ade80",lineHeight:1}}>{s.v}</div>
                  <div style={{fontSize:11,color:"rgba(255,255,255,0.5)",marginTop:4}}>{s.l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* SEARCH BAR */}
          <div style={{marginTop:32,background:"rgba(255,255,255,0.08)",backdropFilter:"blur(12px)",borderRadius:16,padding:"12px 12px 12px 20px",display:"flex",alignItems:"center",gap:12,border:"1px solid rgba(255,255,255,0.15)",maxWidth:760}}>
            <span style={{fontSize:16}}>🔍</span>
            <input value={search} onChange={e=>setSearch(e.target.value)}
              placeholder="Search agent name, agency, or city…"
              style={{flex:1,background:"transparent",border:"none",color:"#fff",fontSize:14,outline:"none",fontFamily:"inherit"}}/>
            <div style={{width:1,height:26,background:"rgba(255,255,255,0.15)"}}/>
            <select value={cityF} onChange={e=>setCityF(e.target.value)}
              style={{background:"transparent",border:"none",color:"rgba(255,255,255,0.8)",fontSize:13,cursor:"pointer",fontFamily:"inherit",padding:"0 8px"}}>
              {CITIES_FILTER.map(c=><option key={c} style={{color:"#0f172a"}}>{c}</option>)}
            </select>
            <button style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:10,padding:"10px 24px",fontSize:13,fontWeight:600,cursor:"pointer",whiteSpace:"nowrap"}}>
              Search
            </button>
          </div>
        </div>
      </div>

      {/* FILTERS + GRID */}
      <div style={{maxWidth:1160,margin:"0 auto",padding:"28px 24px 64px"}}>
        {/* Filter row */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24,flexWrap:"wrap",gap:12}}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <span style={{fontSize:13,color:"#64748b",fontWeight:500}}>Specialization:</span>
            {SPEC_FILTER.map(s=>(
              <button key={s} onClick={()=>setSpecF(s)}
                style={{padding:"6px 16px",borderRadius:100,fontSize:12,fontWeight:600,cursor:"pointer",border:"1.5px solid",fontFamily:"inherit",transition:"all 0.15s",
                  borderColor:specF===s?"#16a34a":"#e2e8f0",background:specF===s?"#16a34a":"#fff",color:specF===s?"#fff":"#475569"}}>
                {s}
              </button>
            ))}
            <label style={{display:"flex",alignItems:"center",gap:6,cursor:"pointer",fontSize:12,fontWeight:600,color:verOnly?"#16a34a":"#64748b",marginLeft:4}}>
              <div onClick={()=>setVerOnly(!verOnly)}
                style={{width:16,height:16,borderRadius:4,border:"2px solid "+(verOnly?"#16a34a":"#cbd5e1"),background:verOnly?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",flexShrink:0,transition:"all 0.15s"}}>
                {verOnly&&<svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>}
              </div>
              Verified Only
            </label>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:12,color:"#94a3b8"}}><b style={{color:"#0f172a"}}>{filtered.length}</b> agents found</span>
            <select value={sortBy} onChange={e=>setSortBy(e.target.value)}
              style={{border:"1px solid #e2e8f0",borderRadius:10,padding:"7px 12px",fontSize:12,color:"#475569",background:"#fff",cursor:"pointer",fontFamily:"inherit"}}>
              {["Top Rated","Most Deals","Most Experienced"].map(o=><option key={o}>{o}</option>)}
            </select>
          </div>
        </div>

        {/* AGENT CARDS GRID */}
        {filtered.length===0?(
          <div style={{textAlign:"center",padding:"70px 0",color:"#94a3b8"}}>
            <div style={{fontSize:48,marginBottom:12}}>👥</div>
            <div style={{fontSize:16,fontWeight:600,color:"#475569",marginBottom:6}}>No agents found</div>
            <p style={{fontSize:13}}>Try adjusting your filters.</p>
          </div>
        ):(
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(300px,1fr))",gap:20}}>
            {filtered.map((agent,i)=>(
              <AgentCard key={agent.id} agent={agent} index={i}
                onClick={()=>{ setAgentId(agent.id); setPage("agentprofile"); }}/>
            ))}
          </div>
        )}
      </div>

      {/* BECOME AN AGENT CTA */}
      <div style={{background:"linear-gradient(135deg,#0a1628,#0f2d4a)",padding:"56px 40px",textAlign:"center",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",inset:0,opacity:0.05,backgroundImage:"radial-gradient(circle,#60a5fa 1px,transparent 1px)",backgroundSize:"24px 24px"}}/>
        <div style={{position:"relative",zIndex:1}}>
          <div style={{fontSize:40,marginBottom:14}}>🤝</div>
          <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:32,fontWeight:800,color:"#fff",marginBottom:12,letterSpacing:"-0.5px"}}>
            Are You a Property Agent?
          </h2>
          <p style={{color:"rgba(255,255,255,0.6)",fontSize:15,marginBottom:28,maxWidth:480,margin:"0 auto 28px"}}>
            Join Pakistan's most trusted network of real estate professionals. Get verified, list properties, and grow your client base.
          </p>
          <div style={{display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap"}}>
            <button onClick={()=>setShowReg(true)} style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"13px 32px",fontSize:14,fontWeight:700,cursor:"pointer"}}>
              Register as Agent →
            </button>
            <button onClick={()=>setShowReg(true)} style={{background:"rgba(255,255,255,0.08)",color:"rgba(255,255,255,0.8)",border:"1px solid rgba(255,255,255,0.2)",borderRadius:12,padding:"13px 28px",fontSize:14,fontWeight:600,cursor:"pointer",backdropFilter:"blur(8px)"}}>
              Learn More
            </button>
          </div>
        </div>
      </div>

      {showReg && <RegisterAgentModal onClose={()=>setShowReg(false)}/>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// REGISTER AS AGENT MODAL
// ═══════════════════════════════════════════════════════════
const REG_STEPS = ["Personal Info","Professional Details","Verification"];

function RegisterAgentModal({ onClose }) {
  const [step,       setStep]       = useState(0);
  const [submitted,  setSubmitted]  = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    // Step 0
    fullName:"", phone:"", email:"", city:"", cnic:"", gender:"",
    // Step 1
    agencyName:"", agencyType:"Independent", experience:"", specializations:[],
    areas:"", languages:"", bio:"",
    // Step 2
    cnicFront:"", cnicBack:"", agreeTerms:false,
  });
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const toggleSpec = s => setForm(f=>({...f,specializations:f.specializations.includes(s)?f.specializations.filter(x=>x!==s):[...f.specializations,s]}));
  const refId = useState(()=>"AGT-"+Math.floor(Math.random()*90000+10000))[0];

  // Lock body scroll
  useEffect(()=>{
    document.body.style.overflow="hidden";
    return()=>{ document.body.style.overflow=""; };
  },[]);

  function handleSubmit(){
    setSubmitting(true);
    setTimeout(()=>{ setSubmitting(false); setSubmitted(true); },2000);
  }

  const FI = ({label,k,type,ph,half})=>{
    const [foc,setFoc]=useState(false);
    return(
      <div style={{marginBottom:14,gridColumn:half?"span 1":"span 2"}}>
        <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>{label}</div>
        <input type={type||"text"} value={form[k]} placeholder={ph||""} onChange={e=>set(k,e.target.value)}
          onFocus={()=>setFoc(true)} onBlur={()=>setFoc(false)}
          style={{width:"100%",border:"1.5px solid "+(foc?"#16a34a":"#e2e8f0"),borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}/>
      </div>
    );
  };

  const SE = ({label,k,children,half})=>{
    const [foc,setFoc]=useState(false);
    return(
      <div style={{marginBottom:14,gridColumn:half?"span 1":"span 2"}}>
        <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>{label}</div>
        <select value={form[k]} onChange={e=>set(k,e.target.value)} onFocus={()=>setFoc(true)} onBlur={()=>setFoc(false)}
          style={{width:"100%",border:"1.5px solid "+(foc?"#16a34a":"#e2e8f0"),borderRadius:10,padding:"10px 13px",fontSize:13,color:form[k]?"#0f172a":"#94a3b8",outline:"none",boxSizing:"border-box",fontFamily:"inherit",background:"#fff",cursor:"pointer",appearance:"none"}}>
          {children}
        </select>
      </div>
    );
  };

  return (
    <div style={{position:"fixed",inset:0,zIndex:9000,display:"flex",alignItems:"center",justifyContent:"center",padding:"16px"}}
      onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
      {/* Backdrop */}
      <div style={{position:"absolute",inset:0,background:"rgba(10,22,40,0.75)",backdropFilter:"blur(6px)"}}/>

      {/* Modal */}
      <div style={{position:"relative",background:"#fff",borderRadius:24,width:"100%",maxWidth:580,maxHeight:"92vh",overflowY:"auto",boxShadow:"0 40px 80px rgba(0,0,0,0.4)",animation:"fadeUp 0.35s cubic-bezier(0.22,1,0.36,1) both"}}>

        {/* Header */}
        <div style={{background:"linear-gradient(135deg,#0a1628,#0f2d4a)",borderRadius:"24px 24px 0 0",padding:"24px 28px 20px",position:"sticky",top:0,zIndex:2}}>
          <div style={{position:"absolute",inset:0,borderRadius:"24px 24px 0 0",opacity:0.07,backgroundImage:"radial-gradient(circle,#60a5fa 1px,transparent 1px)",backgroundSize:"22px 22px"}}/>
          <div style={{position:"relative",display:"flex",alignItems:"flex-start",justifyContent:"space-between"}}>
            <div>
              <div style={{fontSize:10,fontWeight:700,color:"#4ade80",textTransform:"uppercase",letterSpacing:"0.12em",marginBottom:6}}>🤝 Join the Network</div>
              <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#fff",marginBottom:2}}>Register as an Agent</h2>
              <p style={{color:"rgba(255,255,255,0.5)",fontSize:12}}>Step {step+1} of {REG_STEPS.length} — {REG_STEPS[step]}</p>
            </div>
            <button onClick={onClose} style={{background:"rgba(255,255,255,0.1)",border:"none",color:"rgba(255,255,255,0.7)",width:34,height:34,borderRadius:"50%",fontSize:16,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>✕</button>
          </div>

          {/* Step progress bar */}
          {!submitted&&(
            <div style={{display:"flex",gap:6,marginTop:16}}>
              {REG_STEPS.map((s,i)=>(
                <div key={s} style={{flex:1,height:3,borderRadius:100,background:i<=step?"#4ade80":"rgba(255,255,255,0.15)",transition:"background 0.4s"}}/>
              ))}
            </div>
          )}
        </div>

        {/* Body */}
        <div style={{padding:"28px 28px 24px"}}>

          {submitted ? (
            <div style={{textAlign:"center",padding:"20px 0 10px"}}>
              <div style={{width:72,height:72,borderRadius:"50%",background:"#dcfce7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:36,margin:"0 auto 16px"}}>🎉</div>
              <h3 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:10}}>Application Submitted!</h3>
              <p style={{color:"#64748b",fontSize:13,lineHeight:1.75,marginBottom:22}}>
                Welcome aboard! Your application has been received. Our team will verify your details and get back to you within <strong style={{color:"#16a34a"}}>48 hours</strong>.
              </p>
              <div style={{background:"#f0fdf4",borderRadius:14,padding:"14px 18px",marginBottom:24,textAlign:"left"}}>
                {[["Application ID",refId],["Name",form.fullName||"—"],["City",form.city||"—"],["Agency",form.agencyName||"Independent"],["Status","Under Review 🔍"]].map(([k,v])=>(
                  <div key={k} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"6px 0",borderBottom:"1px solid #dcfce7"}}>
                    <span style={{color:"#64748b"}}>{k}</span>
                    <span style={{fontWeight:700,color:"#0f172a"}}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{display:"flex",gap:10}}>
                <button onClick={onClose} style={{flex:1,background:"#f1f5f1",color:"#475569",border:"none",borderRadius:12,padding:"12px 0",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Close</button>
                <button onClick={onClose} style={{flex:1,background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"12px 0",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Back to Agents</button>
              </div>
            </div>
          ) : (
            <>
              {/* STEP 0 — Personal Info */}
              {step===0&&(
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 14px"}}>
                  <FI label="Full Name *"    k="fullName" ph="Muhammad Ali Khan" />
                  <FI label="Phone Number *" k="phone"    ph="03XX-XXXXXXX" type="tel" half/>
                  <FI label="Email Address *" k="email"   ph="you@example.com" type="email" half/>
                  <SE label="City *" k="city" half>
                    <option value="">Select City</option>
                    {CITIES_LIST.map(c=><option key={c}>{c}</option>)}
                  </SE>
                  <FI label="CNIC Number *"  k="cnic"     ph="XXXXX-XXXXXXX-X" half/>
                  <SE label="Gender" k="gender" half>
                    <option value="">Select</option>
                    <option>Male</option><option>Female</option><option>Prefer not to say</option>
                  </SE>
                </div>
              )}

              {/* STEP 1 — Professional Details */}
              {step===1&&(
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 14px"}}>
                  <FI label="Agency / Company Name" k="agencyName" ph="Leave blank if independent"/>
                  <SE label="Agency Type" k="agencyType" half>
                    <option>Independent</option>
                    <option>Real Estate Agency</option>
                    <option>Property Developer</option>
                    <option>Builder / Contractor</option>
                  </SE>
                  <SE label="Years of Experience *" k="experience" half>
                    <option value="">Select</option>
                    {["Less than 1 year","1–2 years","3–5 years","6–10 years","10+ years"].map(e=><option key={e}>{e}</option>)}
                  </SE>
                  <div style={{marginBottom:14,gridColumn:"span 2"}}>
                    <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>Specializations *</div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:7}}>
                      {["Residential","Commercial","Plots & Land","Luxury","Rentals","Investment","Farmhouses","Offices"].map(s=>{
                        const checked=form.specializations.includes(s);
                        return(
                          <button key={s} onClick={()=>toggleSpec(s)}
                            style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",borderRadius:9,border:"1.5px solid",fontFamily:"inherit",
                              borderColor:checked?"#16a34a":"#e2e8f0",background:checked?"#f0fdf4":"#fafafa",cursor:"pointer",textAlign:"left"}}>
                            <div style={{width:15,height:15,borderRadius:4,flexShrink:0,border:"2px solid "+(checked?"#16a34a":"#cbd5e1"),background:checked?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center"}}>
                              {checked&&<svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>}
                            </div>
                            <span style={{fontSize:12,fontWeight:500,color:checked?"#14532d":"#475569"}}>{s}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <FI label="Areas / Societies Covered" k="areas" ph="e.g. DHA Phase 6, Bahria Town, Gulshan"/>
                  <FI label="Languages Spoken" k="languages" ph="e.g. Urdu, English, Punjabi" half/>
                  <SE label="Primary City" k="city" half>
                    <option value="">Select</option>
                    {CITIES_LIST.map(c=><option key={c}>{c}</option>)}
                  </SE>
                  <div style={{marginBottom:14,gridColumn:"span 2"}}>
                    <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>Professional Bio</div>
                    <textarea value={form.bio} rows={3} placeholder="Tell clients about your experience, achievements, and approach…" onChange={e=>set("bio",e.target.value)}
                      style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"10px 13px",fontSize:13,color:"#0f172a",outline:"none",resize:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                      onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                    <div style={{textAlign:"right",fontSize:11,color:"#94a3b8",marginTop:4}}>{form.bio.length}/400</div>
                  </div>
                </div>
              )}

              {/* STEP 2 — Verification */}
              {step===2&&(
                <div>
                  <div style={{background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:12,padding:"13px 16px",marginBottom:20,display:"flex",gap:10,alignItems:"flex-start"}}>
                    <span style={{fontSize:18,flexShrink:0}}>🔒</span>
                    <p style={{fontSize:12,color:"#14532d",lineHeight:1.65}}>Your documents are encrypted and used only for identity verification. They will never be shared with third parties.</p>
                  </div>

                  {/* CNIC upload boxes */}
                  {[["CNIC Front","cnicFront","📄"],["CNIC Back","cnicBack","📄"]].map(([label,k,icon])=>(
                    <div key={k} style={{marginBottom:16}}>
                      <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:8}}>{label} *</div>
                      <label style={{display:"block",border:"2px dashed "+(form[k]?"#16a34a":"#d1fae5"),borderRadius:12,padding:"20px",textAlign:"center",cursor:"pointer",background:form[k]?"#f0fdf4":"#fafafa",transition:"all 0.2s"}}>
                        {form[k] ? (
                          <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
                            <span style={{fontSize:20}}>✅</span>
                            <div>
                              <div style={{fontSize:12,fontWeight:700,color:"#14532d"}}>File uploaded</div>
                              <div style={{fontSize:10,color:"#4ade80",marginTop:1}}>{form[k]}</div>
                            </div>
                          </div>
                        ):(
                          <div>
                            <div style={{fontSize:28,marginBottom:6}}>{icon}</div>
                            <div style={{fontSize:12,fontWeight:600,color:"#475569",marginBottom:2}}>Click to upload {label}</div>
                            <div style={{fontSize:11,color:"#94a3b8"}}>JPG, PNG or PDF · Max 5MB</div>
                          </div>
                        )}
                        <input type="file" accept="image/*,.pdf" style={{display:"none"}}
                          onChange={e=>{ if(e.target.files[0]) set(k, e.target.files[0].name); }}/>
                      </label>
                    </div>
                  ))}

                  {/* Benefits */}
                  <div style={{background:"linear-gradient(135deg,#0a1628,#0f2d4a)",borderRadius:14,padding:"16px 18px",marginBottom:18}}>
                    <div style={{fontSize:10,fontWeight:700,color:"#4ade80",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:12}}>✨ What You Get</div>
                    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                      {["Verified Agent Badge","Unlimited Listings","Priority Search Placement","Direct Lead Notifications","Analytics Dashboard","24/7 Support"].map(b=>(
                        <div key={b} style={{display:"flex",alignItems:"center",gap:7,color:"#d1fae5",fontSize:12}}>
                          <div style={{width:5,height:5,borderRadius:"50%",background:"#4ade80",flexShrink:0}}/>
                          {b}
                        </div>
                      ))}
                    </div>
                  </div>

                  <label style={{display:"flex",alignItems:"flex-start",gap:10,cursor:"pointer"}}>
                    <div onClick={()=>set("agreeTerms",!form.agreeTerms)}
                      style={{width:18,height:18,borderRadius:5,flexShrink:0,marginTop:1,border:"2px solid "+(form.agreeTerms?"#16a34a":"#cbd5e1"),background:form.agreeTerms?"#16a34a":"#fff",display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",transition:"all 0.15s"}}>
                      {form.agreeTerms&&<svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>}
                    </div>
                    <span style={{fontSize:12,color:"#475569",lineHeight:1.65}}>I agree to Aashiana's <a href="#" style={{color:"#16a34a",fontWeight:600}}>Agent Terms of Service</a>, confirm all information is accurate, and consent to identity verification.</span>
                  </label>
                </div>
              )}

              {/* NAV */}
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:24,paddingTop:20,borderTop:"1px solid #f1f5f9"}}>
                <button onClick={()=>{ if(step>0) setStep(s=>s-1); else onClose(); }}
                  style={{padding:"10px 22px",borderRadius:12,border:"1.5px solid #e2e8f0",background:"#fff",color:"#475569",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
                  {step===0?"Cancel":"← Back"}
                </button>
                {step<2 ? (
                  <button onClick={()=>setStep(s=>s+1)}
                    style={{padding:"10px 26px",borderRadius:12,background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                    Continue →
                  </button>
                ):(
                  <button onClick={handleSubmit} disabled={!form.agreeTerms||submitting}
                    style={{padding:"10px 26px",borderRadius:12,background:form.agreeTerms?"linear-gradient(135deg,#16a34a,#15803d)":"#e2e8f0",color:form.agreeTerms?"#fff":"#94a3b8",border:"none",fontSize:13,fontWeight:700,cursor:form.agreeTerms?"pointer":"not-allowed",display:"flex",alignItems:"center",gap:6,fontFamily:"inherit"}}>
                    {submitting?<><span style={{width:13,height:13,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}}/>Submitting…</>:"🚀 Submit Application"}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function AgentCard({ agent, index, onClick }) {
  const [hov, setHov] = useState(false);
  const listingCount  = ALL_PROPERTIES.filter(p=>agent.listings?.includes(p.id)).length;
  return (
    <div onMouseEnter={()=>setHov(true)} onMouseLeave={()=>setHov(false)} onClick={onClick}
      style={{background:"#fff",borderRadius:20,overflow:"hidden",cursor:"pointer",
        transform:hov?"translateY(-6px)":"translateY(0)",
        boxShadow:hov?"0 20px 48px rgba(15,23,42,0.13)":"0 3px 16px rgba(15,23,42,0.07)",
        transition:"transform 0.3s cubic-bezier(0.34,1.56,0.64,1),box-shadow 0.3s",
        animation:"fadeUp 0.45s ease both",animationDelay:`${index*55}ms`}}>
      {/* Card top banner */}
      <div style={{height:72,background:`linear-gradient(135deg,${agent.avatarBg}22,${agent.avatarBg}44)`,position:"relative",borderBottom:"1px solid #f1f5f9"}}>
        <div style={{position:"absolute",bottom:-28,left:20}}>
          <div style={{width:56,height:56,borderRadius:"50%",background:agent.avatarBg,
            display:"flex",alignItems:"center",justifyContent:"center",
            fontFamily:"'Playfair Display',serif",fontSize:19,fontWeight:800,color:"#fff",
            border:"3px solid #fff",boxShadow:"0 4px 12px rgba(0,0,0,0.15)"}}>
            {agent.avatar}
          </div>
        </div>
        {agent.verified&&(
          <div style={{position:"absolute",top:12,right:12,background:"#dcfce7",color:"#14532d",fontSize:10,fontWeight:700,borderRadius:100,padding:"3px 10px",display:"flex",alignItems:"center",gap:4}}>
            <svg width="10" height="10" fill="#16a34a" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0 1 12 2.944a11.955 11.955 0 0 1-8.618 3.04A12.02 12.02 0 0 0 3 9c0 5.591 3.824 10.29 9 11.622C17.176 19.29 21 14.591 21 9c0-1.072-.145-2.112-.382-3.016z"/></svg>
            Verified
          </div>
        )}
      </div>

      {/* Card body */}
      <div style={{padding:"36px 20px 20px"}}>
        <div style={{marginBottom:12}}>
          <h3 style={{fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:17,color:"#0f172a",marginBottom:3}}>{agent.name}</h3>
          <div style={{fontSize:12,color:"#64748b",marginBottom:2}}>{agent.title}</div>
          <div style={{fontSize:11,color:agent.avatarBg,fontWeight:600}}>{agent.agency}</div>
        </div>

        {/* Rating row */}
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:14}}>
          <span style={{color:"#f59e0b",fontSize:12,letterSpacing:1}}>
            {"★".repeat(Math.round(agent.rating))}{"☆".repeat(5-Math.round(agent.rating))}
          </span>
          <span style={{fontSize:12,fontWeight:700,color:"#0f172a"}}>{agent.rating}</span>
          <span style={{fontSize:11,color:"#94a3b8"}}>({agent.reviews} reviews)</span>
        </div>

        {/* Stats row */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:14}}>
          {[{v:agent.deals,l:"Deals"},{v:agent.exp+"yr",l:"Experience"},{v:listingCount,l:"Listings"}].map(s=>(
            <div key={s.l} style={{background:"#f8faf8",borderRadius:10,padding:"8px 0",textAlign:"center"}}>
              <div style={{fontWeight:800,fontSize:16,color:"#0f172a",lineHeight:1}}>{s.v}</div>
              <div style={{fontSize:10,color:"#94a3b8",marginTop:3}}>{s.l}</div>
            </div>
          ))}
        </div>

        {/* Specialization tags */}
        <div style={{display:"flex",flexWrap:"wrap",gap:5,marginBottom:16}}>
          {agent.specialization.map(s=>(
            <span key={s} style={{background:`${agent.avatarBg}18`,color:agent.avatarBg,fontSize:10,fontWeight:600,borderRadius:100,padding:"3px 10px"}}>
              {s}
            </span>
          ))}
        </div>

        {/* Location & actions */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",paddingTop:12,borderTop:"1px solid #f1f5f9"}}>
          <span style={{fontSize:12,color:"#64748b",display:"flex",alignItems:"center",gap:4}}>📍 {agent.city}</span>
          <div style={{display:"flex",gap:7}}>
            <a href={"https://wa.me/"+agent.whatsapp} target="_blank" rel="noreferrer"
              onClick={e=>e.stopPropagation()}
              style={{width:32,height:32,borderRadius:"50%",background:"#dcfce7",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,textDecoration:"none",transition:"background 0.2s"}}
              onMouseEnter={e=>e.currentTarget.style.background="#bbf7d0"}
              onMouseLeave={e=>e.currentTarget.style.background="#dcfce7"}>
              💬
            </a>
            <a href={"tel:"+agent.phone} onClick={e=>e.stopPropagation()}
              style={{width:32,height:32,borderRadius:"50%",background:"#f0fdf4",border:"1px solid #bbf7d0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,textDecoration:"none",transition:"background 0.2s"}}
              onMouseEnter={e=>e.currentTarget.style.background="#dcfce7"}
              onMouseLeave={e=>e.currentTarget.style.background="#f0fdf4"}>
              📞
            </a>
            <button
              style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:8,padding:"0 14px",fontSize:11,fontWeight:700,cursor:"pointer",height:32,fontFamily:"inherit"}}>
              View →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// AGENT PROFILE PAGE
// ═══════════════════════════════════════════════════════════
function AgentProfilePage({ setPage, agentId, setDetailId }) {
  const agent     = AGENTS.find(a=>a.id===agentId) || AGENTS[0];
  const listings  = ALL_PROPERTIES.filter(p=>agent.listings?.includes(p.id));
  const [msgSent, setMsgSent]   = useState(false);
  const [msgLoad, setMsgLoad]   = useState(false);
  const [form, setForm]         = useState({name:"",phone:"",email:"",message:"I'd like to work with you on finding/selling a property."});
  const [activeTab, setActiveTab] = useState("Listings");

  function sendMsg(){
    if(!form.name||!form.phone) return;
    setMsgLoad(true);
    setTimeout(()=>{setMsgLoad(false);setMsgSent(true);},1400);
  }

  // Fake reviews
  const REVIEWS = [
    {name:"Imran Butt",    date:"Jan 2025", rating:5, text:"Extremely professional and honest. Found us our dream home in DHA within 2 weeks!"},
    {name:"Fatima Zahra",  date:"Dec 2024", rating:5, text:"Highly recommended! Guided us through every step and secured the best price."},
    {name:"Asad Mehmood",  date:"Nov 2024", rating:4, text:"Very knowledgeable about the market. Responsive and easy to work with."},
  ];

  return (
    <div style={{background:"#f4f3f0",minHeight:"100vh",paddingTop:58}}>
      {/* Breadcrumb */}
      <div style={{background:"#fff",borderBottom:"1px solid #e2ece2",padding:"10px 36px",display:"flex",alignItems:"center",gap:6,fontSize:12,color:"#94a3b8"}}>
        <span onClick={()=>setPage("home")} style={{cursor:"pointer"}}>Home</span>
        <span>›</span>
        <span onClick={()=>setPage("agents")} style={{cursor:"pointer"}}>Agents</span>
        <span>›</span>
        <span style={{color:"#0f172a",fontWeight:600}}>{agent.name}</span>
      </div>

      <div style={{maxWidth:1160,margin:"0 auto",padding:"28px 28px 64px"}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 320px",gap:24,alignItems:"flex-start"}}>

          {/* LEFT */}
          <div>
            {/* Profile hero card */}
            <div style={{background:"#fff",borderRadius:20,overflow:"hidden",marginBottom:20,boxShadow:"0 3px 20px rgba(15,23,42,0.07)"}}>
              {/* Banner */}
              <div style={{height:110,background:`linear-gradient(135deg,${agent.avatarBg},${agent.avatarBg}99)`,position:"relative"}}>
                <div style={{position:"absolute",inset:0,opacity:0.15,backgroundImage:"radial-gradient(circle,rgba(255,255,255,0.8) 1px,transparent 1px)",backgroundSize:"20px 20px"}}/>
                <div style={{position:"absolute",bottom:-36,left:28}}>
                  <div style={{width:72,height:72,borderRadius:"50%",background:agent.avatarBg,
                    display:"flex",alignItems:"center",justifyContent:"center",
                    fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#fff",
                    border:"4px solid #fff",boxShadow:"0 6px 20px rgba(0,0,0,0.2)"}}>
                    {agent.avatar}
                  </div>
                </div>
                {agent.verified&&(
                  <div style={{position:"absolute",bottom:12,right:20,background:"rgba(255,255,255,0.95)",color:"#14532d",fontSize:11,fontWeight:700,borderRadius:100,padding:"4px 12px",display:"flex",alignItems:"center",gap:5}}>
                    <svg width="11" height="11" fill="#16a34a" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0 1 12 2.944a11.955 11.955 0 0 1-8.618 3.04A12.02 12.02 0 0 0 3 9c0 5.591 3.824 10.29 9 11.622C17.176 19.29 21 14.591 21 9c0-1.072-.145-2.112-.382-3.016z"/></svg>
                    Aashiana Verified
                  </div>
                )}
              </div>
              {/* Info */}
              <div style={{padding:"46px 28px 24px"}}>
                <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
                  <div>
                    <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:800,color:"#0f172a",marginBottom:4}}>{agent.name}</h1>
                    <div style={{fontSize:13,color:"#64748b",marginBottom:3}}>{agent.title}</div>
                    <div style={{fontSize:12,fontWeight:600,color:agent.avatarBg}}>{agent.agency}</div>
                  </div>
                  <div style={{display:"flex",gap:10}}>
                    <a href={"tel:"+agent.phone}
                      style={{display:"flex",alignItems:"center",gap:6,background:"#f0fdf4",border:"1.5px solid #bbf7d0",borderRadius:10,padding:"9px 18px",fontSize:12,fontWeight:600,color:"#16a34a",textDecoration:"none"}}>
                      📞 {agent.phone}
                    </a>
                    <a href={"https://wa.me/"+agent.whatsapp} target="_blank" rel="noreferrer"
                      style={{display:"flex",alignItems:"center",gap:6,background:"#dcfce7",border:"1.5px solid #bbf7d0",borderRadius:10,padding:"9px 18px",fontSize:12,fontWeight:600,color:"#14532d",textDecoration:"none"}}>
                      💬 WhatsApp
                    </a>
                  </div>
                </div>

                {/* Stats strip */}
                <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginTop:22,paddingTop:20,borderTop:"1px solid #f1f5f9"}}>
                  {[{v:agent.rating+"★",l:"Rating"},{v:agent.reviews,l:"Reviews"},{v:agent.deals,l:"Deals Closed"},{v:agent.exp+" yrs",l:"Experience"}].map(s=>(
                    <div key={s.l} style={{textAlign:"center",background:"#f8faf8",borderRadius:12,padding:"12px 8px"}}>
                      <div style={{fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:18,color:agent.avatarBg,lineHeight:1}}>{s.v}</div>
                      <div style={{fontSize:10,color:"#94a3b8",marginTop:4}}>{s.l}</div>
                    </div>
                  ))}
                </div>

                {/* Tags */}
                <div style={{display:"flex",gap:7,flexWrap:"wrap",marginTop:16}}>
                  {agent.specialization.map(s=>(
                    <span key={s} style={{background:`${agent.avatarBg}15`,color:agent.avatarBg,fontSize:11,fontWeight:600,borderRadius:100,padding:"4px 12px"}}>{s}</span>
                  ))}
                  <span style={{background:"#f1f5f9",color:"#64748b",fontSize:11,fontWeight:600,borderRadius:100,padding:"4px 12px"}}>📍 {agent.city}</span>
                  <span style={{background:"#f1f5f9",color:"#64748b",fontSize:11,fontWeight:600,borderRadius:100,padding:"4px 12px"}}>🗣 {(agent.languages||["Urdu","English"]).join(", ")}</span>
                </div>
              </div>
            </div>

            {/* TABS */}
            <div style={{display:"flex",gap:4,background:"#fff",borderRadius:14,padding:5,boxShadow:"0 2px 8px rgba(15,23,42,0.05)",marginBottom:20}}>
              {["Listings","About","Reviews"].map(t=>(
                <button key={t} onClick={()=>setActiveTab(t)}
                  style={{flex:1,padding:"9px 0",borderRadius:10,fontSize:13,fontWeight:600,cursor:"pointer",border:"none",fontFamily:"inherit",
                    background:activeTab===t?"#16a34a":"transparent",color:activeTab===t?"#fff":"#64748b",transition:"all 0.2s"}}>
                  {t} {t==="Listings"?`(${listings.length})`:t==="Reviews"?`(${agent.reviews})`:""}
                </button>
              ))}
            </div>

            {/* Listings tab */}
            {activeTab==="Listings"&&(
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
                {listings.length===0?(
                  <div style={{gridColumn:"1/3",textAlign:"center",padding:"40px",color:"#94a3b8",background:"#fff",borderRadius:16}}>
                    No active listings right now.
                  </div>
                ):listings.map((p,i)=>(
                  <div key={p.id} onClick={()=>{setDetailId(p.id);setPage("detail");}}
                    style={{background:"#fff",borderRadius:16,overflow:"hidden",cursor:"pointer",boxShadow:"0 2px 12px rgba(15,23,42,0.06)",transition:"all 0.25s"}}
                    onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-4px)";e.currentTarget.style.boxShadow="0 14px 32px rgba(15,23,42,0.12)";}}
                    onMouseLeave={e=>{e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow="0 2px 12px rgba(15,23,42,0.06)";}}>
                    <div style={{height:155,overflow:"hidden",position:"relative"}}>
                      <img src={p.image} alt={p.title} style={{width:"100%",height:"100%",objectFit:"cover",transition:"transform 0.4s"}}
                        onMouseEnter={e=>e.target.style.transform="scale(1.06)"} onMouseLeave={e=>e.target.style.transform="scale(1)"}/>
                      <div style={{position:"absolute",bottom:8,left:10,fontFamily:"'Playfair Display',serif",fontSize:16,fontWeight:700,color:"#fff",textShadow:"0 1px 6px rgba(0,0,0,0.6)"}}>
                        {fmtPrice(p.price,p.type)}
                      </div>
                      <div style={{position:"absolute",top:8,right:8,background:"rgba(255,255,255,0.92)",borderRadius:100,padding:"2px 10px",fontSize:10,fontWeight:700,color:"#0f172a",textTransform:"uppercase",letterSpacing:"0.06em"}}>
                        {p.type==="sale"?"For Sale":p.type==="rent"?"For Rent":"Commercial"}
                      </div>
                    </div>
                    <div style={{padding:"11px 14px 13px"}}>
                      <div style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:14,color:"#0f172a",marginBottom:3}}>{p.title}</div>
                      <div style={{fontSize:11,color:"#94a3b8",marginBottom:8}}>📍 {p.area}, {p.city}</div>
                      <div style={{display:"flex",gap:10,fontSize:11,color:"#64748b"}}>
                        {p.beds!==null&&<span>🛏 {p.beds}</span>}
                        {p.baths!==null&&<span>🚿 {p.baths}</span>}
                        {p.marla&&<span>📐 {p.marla}M</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* About tab */}
            {activeTab==="About"&&(
              <div style={{background:"#fff",borderRadius:16,padding:"24px 26px",boxShadow:"0 2px 12px rgba(15,23,42,0.05)"}}>
                <div style={{fontSize:11,fontWeight:700,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.1em",marginBottom:14}}>About {agent.name}</div>
                <p style={{color:"#475569",fontSize:14,lineHeight:1.85,marginBottom:20}}>{agent.bio}</p>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                  {[
                    {icon:"🏙️",label:"Base City",value:agent.city},
                    {icon:"📍",label:"Areas Covered",value:agent.area},
                    {icon:"🏢",label:"Agency",value:agent.agency},
                    {icon:"📅",label:"Experience",value:agent.exp+" Years"},
                    {icon:"🗣",label:"Languages",value:(agent.languages||["Urdu","English"]).join(", ")},
                    {icon:"📧",label:"Email",value:agent.email},
                  ].map(item=>(
                    <div key={item.label} style={{background:"#f8faf8",borderRadius:12,padding:"12px 14px",display:"flex",gap:10,alignItems:"flex-start"}}>
                      <span style={{fontSize:18,flexShrink:0}}>{item.icon}</span>
                      <div>
                        <div style={{fontSize:10,color:"#94a3b8",fontWeight:600,textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:3}}>{item.label}</div>
                        <div style={{fontSize:13,fontWeight:600,color:"#0f172a"}}>{item.value}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews tab */}
            {activeTab==="Reviews"&&(
              <div>
                <div style={{background:"#fff",borderRadius:16,padding:"20px 24px",marginBottom:14,boxShadow:"0 2px 12px rgba(15,23,42,0.05)"}}>
                  <div style={{display:"flex",alignItems:"center",gap:20}}>
                    <div style={{textAlign:"center"}}>
                      <div style={{fontFamily:"'Playfair Display',serif",fontSize:52,fontWeight:800,color:"#0f172a",lineHeight:1}}>{agent.rating}</div>
                      <div style={{color:"#f59e0b",fontSize:18,letterSpacing:2,margin:"4px 0"}}>{"★".repeat(Math.round(agent.rating))}</div>
                      <div style={{fontSize:12,color:"#94a3b8"}}>{agent.reviews} reviews</div>
                    </div>
                    <div style={{flex:1}}>
                      {[5,4,3,2,1].map(star=>{
                        const pct = star===5?60:star===4?28:star===3?8:star===2?3:1;
                        return(
                          <div key={star} style={{display:"flex",alignItems:"center",gap:8,marginBottom:5}}>
                            <span style={{fontSize:11,color:"#64748b",width:12}}>{star}</span>
                            <span style={{color:"#f59e0b",fontSize:11}}>★</span>
                            <div style={{flex:1,height:6,background:"#f1f5f9",borderRadius:100,overflow:"hidden"}}>
                              <div style={{height:"100%",width:pct+"%",background:"linear-gradient(90deg,#f59e0b,#fbbf24)",borderRadius:100}}/>
                            </div>
                            <span style={{fontSize:11,color:"#94a3b8",width:24}}>{pct}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                {REVIEWS.map((r,i)=>(
                  <div key={i} style={{background:"#fff",borderRadius:14,padding:"18px 20px",marginBottom:10,boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
                    <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:8}}>
                      <div style={{display:"flex",alignItems:"center",gap:10}}>
                        <div style={{width:36,height:36,borderRadius:"50%",background:agent.avatarBg+"33",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:14,color:agent.avatarBg}}>
                          {r.name[0]}
                        </div>
                        <div>
                          <div style={{fontWeight:700,fontSize:13,color:"#0f172a"}}>{r.name}</div>
                          <div style={{fontSize:11,color:"#94a3b8"}}>{r.date}</div>
                        </div>
                      </div>
                      <span style={{color:"#f59e0b",fontSize:13}}>{"★".repeat(r.rating)}</span>
                    </div>
                    <p style={{color:"#475569",fontSize:13,lineHeight:1.7}}>{r.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT — sticky contact */}
          <div style={{position:"sticky",top:68}}>
            <div style={{background:"#fff",borderRadius:18,overflow:"hidden",boxShadow:"0 4px 24px rgba(15,23,42,0.1)",marginBottom:14}}>
              <div style={{background:`linear-gradient(135deg,${agent.avatarBg},${agent.avatarBg}cc)`,padding:"16px 18px",display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:44,height:44,borderRadius:"50%",background:"rgba(255,255,255,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Playfair Display',serif",fontSize:16,fontWeight:800,color:"#fff",flexShrink:0}}>
                  {agent.avatar}
                </div>
                <div>
                  <div style={{fontWeight:700,fontSize:14,color:"#fff"}}>{agent.name}</div>
                  <div style={{fontSize:11,color:"rgba(255,255,255,0.75)"}}>{agent.title}</div>
                </div>
              </div>
              <div style={{padding:"18px 18px"}}>
                {msgSent?(
                  <div style={{textAlign:"center",padding:"20px 0"}}>
                    <div style={{fontSize:40,marginBottom:8}}>✅</div>
                    <div style={{fontFamily:"'Playfair Display',serif",fontSize:16,fontWeight:700,color:"#0f172a",marginBottom:6}}>Message Sent!</div>
                    <p style={{color:"#64748b",fontSize:12}}>{agent.name} will reply within 24 hours.</p>
                    <button onClick={()=>setMsgSent(false)} style={{marginTop:12,background:"transparent",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"6px 16px",fontSize:11,color:"#475569",cursor:"pointer",fontFamily:"inherit"}}>Send Another</button>
                  </div>
                ):(
                  <div>
                    <div style={{fontSize:12,fontWeight:700,color:"#0f172a",marginBottom:12,textAlign:"center"}}>Send a Message</div>
                    {[["Name *","name","text","Your full name"],["Phone *","phone","tel","03XX-XXXXXXX"],["Email","email","email","you@email.com"]].map(([l,k,t,ph])=>(
                      <div key={k} style={{marginBottom:10}}>
                        <div style={{fontSize:10,fontWeight:700,color:"#64748b",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>{l}</div>
                        <input type={t} value={form[k]} placeholder={ph} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))}
                          style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"8px 11px",fontSize:12,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                          onFocus={e=>e.target.style.borderColor=agent.avatarBg} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                      </div>
                    ))}
                    <div style={{marginBottom:14}}>
                      <div style={{fontSize:10,fontWeight:700,color:"#64748b",textTransform:"uppercase",letterSpacing:"0.07em",marginBottom:4}}>Message</div>
                      <textarea value={form.message} rows={3} onChange={e=>setForm(f=>({...f,message:e.target.value}))}
                        style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:8,padding:"8px 11px",fontSize:12,color:"#0f172a",outline:"none",resize:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                        onFocus={e=>e.target.style.borderColor=agent.avatarBg} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                    </div>
                    <button onClick={sendMsg} disabled={msgLoad}
                      style={{width:"100%",background:`linear-gradient(135deg,${agent.avatarBg},${agent.avatarBg}cc)`,color:"#fff",border:"none",borderRadius:10,padding:"11px 0",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",gap:6,fontFamily:"inherit"}}>
                      {msgLoad?<><span style={{width:13,height:13,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}}/>Sending…</>:"📩 Send Message"}
                    </button>
                    <div style={{display:"flex",gap:6,marginTop:8}}>
                      <a href={"tel:"+agent.phone} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:4,background:"#f0fdf4",border:"1.5px solid #bbf7d0",borderRadius:8,padding:"7px 0",fontSize:11,fontWeight:600,color:"#16a34a",textDecoration:"none"}}>📞 Call</a>
                      <a href={"https://wa.me/"+agent.whatsapp} target="_blank" rel="noreferrer" style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:4,background:"#dcfce7",border:"1.5px solid #bbf7d0",borderRadius:8,padding:"7px 0",fontSize:11,fontWeight:600,color:"#14532d",textDecoration:"none"}}>💬 WhatsApp</a>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {/* Quick facts */}
            <div style={{background:"#fff",borderRadius:14,padding:"14px 16px",boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
              <div style={{fontSize:10,fontWeight:700,color:"#94a3b8",textTransform:"uppercase",letterSpacing:"0.09em",marginBottom:10}}>Quick Facts</div>
              {[["Agency",agent.agency],["Location",agent.city+" · "+agent.area],["Active Listings",listings.length+" properties"],["Response Time","Under 2 hours"],["Member Since","Jan 2020"]].map(([k,v])=>(
                <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:"1px solid #f8fafc",fontSize:11}}>
                  <span style={{color:"#94a3b8"}}>{k}</span>
                  <span style={{fontWeight:600,color:"#0f172a",textAlign:"right",maxWidth:160}}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// LOGIN GUARD — jab user logged in nahi aur protected page access kare
// ═══════════════════════════════════════════════════════════
function LoginGuard({ setPage }) {
  return (
    <div style={{minHeight:"calc(100vh - 58px)",paddingTop:58,background:"linear-gradient(135deg,#064e3b,#0f172a)",
      display:"flex",alignItems:"center",justifyContent:"center",padding:"20px"}}>
      <div style={{background:"#fff",borderRadius:24,padding:"48px 40px",textAlign:"center",maxWidth:420,width:"100%",
        boxShadow:"0 40px 80px rgba(0,0,0,0.4)",animation:"fadeUp 0.4s ease both"}}>
        <div style={{fontSize:52,marginBottom:16}}>🔒</div>
        <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:800,color:"#0f172a",marginBottom:10}}>
          Pehle Login Karein
        </h2>
        <p style={{color:"#64748b",fontSize:14,lineHeight:1.7,marginBottom:28}}>
          Property list karne ke liye aapka account hona zaroori hai.<br/>
          Sign up bilkul <strong style={{color:"#16a34a"}}>free</strong> hai!
        </p>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          <button onClick={()=>setPage("auth")}
            style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",
              borderRadius:12,padding:"13px 0",fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",
              boxShadow:"0 4px 16px rgba(22,163,74,0.3)"}}>
            Sign In / Sign Up →
          </button>
          <button onClick={()=>setPage("home")}
            style={{background:"#f1f5f1",color:"#475569",border:"none",
              borderRadius:12,padding:"12px 0",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
            ← Wapas Jao
          </button>
        </div>
        <p style={{marginTop:20,fontSize:11,color:"#cbd5e1"}}>
          Already account hai? Sign In karein — 30 seconds mein property post ho jayegi 🚀
        </p>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// AGENT DASHBOARD
// ═══════════════════════════════════════════════════════════

// Fake dashboard data
const DASH_AGENT = AGENTS[0]; // Ahmed Raza
const DASH_LISTINGS = ALL_PROPERTIES.filter(p => DASH_AGENT.listings.includes(p.id)).map(p=>({
  ...p, views: Math.floor(Math.random()*800+100), saves: Math.floor(Math.random()*60+5),
  enquiries: Math.floor(Math.random()*20+2), status:"active", boosted: p.id===1,
}));

const DASH_ENQUIRIES = [
  { id:1, from:"Imran Butt",     phone:"0301-1234567", property:"DHA Phase 6 Corner Villa",   purpose:"Buy",    time:"2 hrs ago",  read:false, msg:"I am interested in this property. Please call me." },
  { id:2, from:"Fatima Zahra",   phone:"0321-9876000", property:"Model Town 5-Marla House",   purpose:"Buy",    time:"5 hrs ago",  read:false, msg:"Can we schedule a viewing this weekend?" },
  { id:3, from:"Asad Mehmood",   phone:"0333-5550001", property:"DHA Phase 6 Corner Villa",   purpose:"Invest", time:"Yesterday",  read:true,  msg:"What is the final price? Is there room for negotiation?" },
  { id:4, from:"Sara Malik",     phone:"0312-0001234", property:"Model Town 5-Marla House",   purpose:"Rent",   time:"2 days ago", read:true,  msg:"Is this available for rent? What is the monthly rent?" },
  { id:5, from:"Kamran Javed",   phone:"0345-7778888", property:"DHA Phase 6 Corner Villa",   purpose:"Buy",    time:"3 days ago", read:true,  msg:"Please send me the complete details and floor plan." },
  { id:6, from:"Nadia Hussain",  phone:"0300-3334444", property:"Model Town 5-Marla House",   purpose:"Buy",    time:"4 days ago", read:true,  msg:"I visited the area. When can I see the property?" },
];

const DASH_STATS_WEEKLY = [
  {day:"Mon", views:42, enquiries:3},{day:"Tue", views:67, enquiries:5},{day:"Wed", views:38, enquiries:2},
  {day:"Thu", views:91, enquiries:8},{day:"Fri", views:55, enquiries:4},{day:"Sat", views:120, enquiries:11},{day:"Sun", views:88, enquiries:7},
];

function AgentDashboard({ setPage, user, setDetailId }) {
  const agent = DASH_AGENT;
  const [activeTab,    setActiveTab]    = useState("Overview");
  const [enquiries,    setEnquiries]    = useState(DASH_ENQUIRIES);
  const [listings,     setListings]     = useState(DASH_LISTINGS);
  const [editListing,  setEditListing]  = useState(null);
  const [showBoost,    setShowBoost]    = useState(null);
  const [notification, setNotification] = useState(null);

  const unread    = enquiries.filter(e=>!e.read).length;
  const totalViews = listings.reduce((s,l)=>s+l.views,0);
  const totalEnq   = listings.reduce((s,l)=>s+l.enquiries,0);
  const totalSaves = listings.reduce((s,l)=>s+l.saves,0);

  function notify(msg, type="success") {
    setNotification({msg,type});
    setTimeout(()=>setNotification(null), 3000);
  }

  function markRead(id) { setEnquiries(es=>es.map(e=>e.id===id?{...e,read:true}:e)); }
  function deleteListing(id) { setListings(ls=>ls.filter(l=>l.id!==id)); notify("Listing removed.","info"); }
  function toggleBoost(id) {
    setListings(ls=>ls.map(l=>l.id===id?{...l,boosted:!l.boosted}:l));
    setShowBoost(null);
    notify("Listing boosted! It will appear at the top of search results. ✨");
  }

  const maxViews = Math.max(...DASH_STATS_WEEKLY.map(d=>d.views));

  const TABS = ["Overview","My Listings","Enquiries","Analytics","Profile","Settings"];

  return (
    <div style={{background:"#f0f4f0",minHeight:"100vh",paddingTop:58,fontFamily:"'Jost',sans-serif"}}>

      {/* Toast notification */}
      {notification&&(
        <div style={{position:"fixed",top:70,right:24,zIndex:9999,
          background:notification.type==="info"?"#1e293b":"#064e3b",
          color:"#fff",borderRadius:12,padding:"12px 20px",fontSize:13,fontWeight:600,
          boxShadow:"0 8px 28px rgba(0,0,0,0.2)",animation:"fadeUp 0.3s ease both",
          display:"flex",alignItems:"center",gap:8}}>
          <span>{notification.type==="info"?"ℹ️":"✅"}</span>{notification.msg}
        </div>
      )}

      {/* Boost modal */}
      {showBoost&&(
        <div style={{position:"fixed",inset:0,zIndex:8000,background:"rgba(10,22,40,0.7)",backdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}
          onClick={()=>setShowBoost(null)}>
          <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:22,padding:"32px 28px",maxWidth:400,width:"100%",boxShadow:"0 32px 64px rgba(0,0,0,0.3)",animation:"fadeUp 0.3s ease both",textAlign:"center"}}>
            <div style={{fontSize:44,marginBottom:12}}>🚀</div>
            <h3 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:8}}>Boost This Listing</h3>
            <p style={{color:"#64748b",fontSize:13,lineHeight:1.7,marginBottom:20}}>
              Boosted listings appear at the <strong>top of search results</strong> and get up to <strong style={{color:"#16a34a"}}>5× more views</strong>.
            </p>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:22}}>
              {[{plan:"7 Days",price:"PKR 500",tag:""},{plan:"30 Days",price:"PKR 1,500",tag:"Popular"},{plan:"90 Days",price:"PKR 3,500",tag:"Best Value"}].map(p=>(
                <div key={p.plan} style={{background:"#f8faf8",borderRadius:12,padding:"12px 8px",border:"1.5px solid #e2e8f0",position:"relative"}}>
                  {p.tag&&<div style={{position:"absolute",top:-8,left:"50%",transform:"translateX(-50%)",background:"#16a34a",color:"#fff",fontSize:8,fontWeight:700,borderRadius:100,padding:"2px 8px",whiteSpace:"nowrap"}}>{p.tag}</div>}
                  <div style={{fontWeight:700,fontSize:12,color:"#0f172a",marginBottom:2}}>{p.plan}</div>
                  <div style={{fontSize:13,fontWeight:800,color:"#16a34a"}}>{p.price}</div>
                </div>
              ))}
            </div>
            <button onClick={()=>toggleBoost(showBoost)}
              style={{width:"100%",background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"12px 0",fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",marginBottom:10}}>
              Boost Now — PKR 1,500
            </button>
            <button onClick={()=>setShowBoost(null)} style={{background:"none",border:"none",color:"#94a3b8",fontSize:13,cursor:"pointer",fontFamily:"inherit"}}>Cancel</button>
          </div>
        </div>
      )}

      {/* Edit listing modal */}
      {editListing&&(
        <div style={{position:"fixed",inset:0,zIndex:8000,background:"rgba(10,22,40,0.7)",backdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",padding:16}}
          onClick={()=>setEditListing(null)}>
          <div onClick={e=>e.stopPropagation()} style={{background:"#fff",borderRadius:22,padding:"28px",maxWidth:480,width:"100%",boxShadow:"0 32px 64px rgba(0,0,0,0.3)",animation:"fadeUp 0.3s ease both"}}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:22}}>
              <h3 style={{fontFamily:"'Playfair Display',serif",fontSize:19,fontWeight:800,color:"#0f172a"}}>Edit Listing</h3>
              <button onClick={()=>setEditListing(null)} style={{background:"#f1f5f1",border:"none",width:32,height:32,borderRadius:"50%",cursor:"pointer",fontSize:14,color:"#64748b"}}>✕</button>
            </div>
            {[["Title","title"],["Price","price"],["City","city"],["Area","area"]].map(([l,k])=>(
              <div key={k} style={{marginBottom:14}}>
                <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>{l}</div>
                <input value={editListing[k]} onChange={e=>setEditListing(el=>({...el,[k]:e.target.value}))}
                  style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"9px 13px",fontSize:13,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit"}}
                  onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
              </div>
            ))}
            <div style={{display:"flex",gap:10,marginTop:20}}>
              <button onClick={()=>setEditListing(null)} style={{flex:1,background:"#f1f5f1",color:"#475569",border:"none",borderRadius:12,padding:"11px 0",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>Cancel</button>
              <button onClick={()=>{setListings(ls=>ls.map(l=>l.id===editListing.id?{...editListing}:l));setEditListing(null);notify("Listing updated successfully!");}}
                style={{flex:2,background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"11px 0",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIDEBAR + MAIN layout */}
      <div style={{display:"flex",minHeight:"calc(100vh - 58px)"}}>

        {/* SIDEBAR */}
        <div style={{width:230,flexShrink:0,background:"linear-gradient(180deg,#0a1628 0%,#0f2d1c 100%)",
          display:"flex",flexDirection:"column",padding:"24px 0",position:"sticky",top:58,height:"calc(100vh - 58px)",overflowY:"auto"}}>
          {/* Agent mini-profile */}
          <div style={{padding:"0 20px 24px",borderBottom:"1px solid rgba(255,255,255,0.07)",marginBottom:8}}>
            <div style={{width:52,height:52,borderRadius:"50%",background:"linear-gradient(135deg,#16a34a,#15803d)",
              display:"flex",alignItems:"center",justifyContent:"center",
              fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:800,color:"#fff",marginBottom:12,border:"2px solid rgba(74,222,128,0.3)"}}>
              {agent.avatar}
            </div>
            <div style={{fontWeight:700,fontSize:14,color:"#fff",marginBottom:2}}>{user?.name||agent.name}</div>
            <div style={{fontSize:11,color:"rgba(255,255,255,0.45)",marginBottom:8}}>{agent.agency}</div>
            <div style={{display:"inline-flex",alignItems:"center",gap:5,background:"rgba(74,222,128,0.12)",border:"1px solid rgba(74,222,128,0.25)",borderRadius:100,padding:"3px 10px"}}>
              <div style={{width:6,height:6,borderRadius:"50%",background:"#4ade80",animation:"pulse 2s infinite"}}/>
              <span style={{fontSize:10,fontWeight:600,color:"#4ade80"}}>Verified Agent</span>
            </div>
          </div>

          {/* Nav items */}
          <div style={{flex:1,padding:"8px 12px"}}>
            {[
              {tab:"Overview",    icon:"📊", badge:null},
              {tab:"My Listings", icon:"🏠", badge:listings.length},
              {tab:"Enquiries",   icon:"💬", badge:unread||null},
              {tab:"Analytics",   icon:"📈", badge:null},
              {tab:"Profile",     icon:"👤", badge:null},
              {tab:"Settings",    icon:"⚙️", badge:null},
            ].map(({tab,icon,badge})=>(
              <div key={tab} onClick={()=>setActiveTab(tab)}
                style={{display:"flex",alignItems:"center",justifyContent:"space-between",
                  padding:"10px 12px",borderRadius:10,cursor:"pointer",marginBottom:2,
                  background:activeTab===tab?"rgba(22,163,74,0.18)":"transparent",
                  transition:"background 0.15s"}}
                onMouseEnter={e=>{ if(activeTab!==tab) e.currentTarget.style.background="rgba(255,255,255,0.05)"; }}
                onMouseLeave={e=>{ if(activeTab!==tab) e.currentTarget.style.background="transparent"; }}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:15}}>{icon}</span>
                  <span style={{fontSize:13,fontWeight:activeTab===tab?700:400,color:activeTab===tab?"#4ade80":"rgba(255,255,255,0.65)"}}>{tab}</span>
                </div>
                {badge&&<div style={{background:"#ef4444",color:"#fff",fontSize:10,fontWeight:700,borderRadius:100,minWidth:18,height:18,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 5px"}}>{badge}</div>}
              </div>
            ))}
          </div>

          {/* Bottom actions */}
          <div style={{padding:"12px 12px 0",borderTop:"1px solid rgba(255,255,255,0.07)"}}>
            <div onClick={()=>setPage("post")}
              style={{display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:10,cursor:"pointer",background:"rgba(22,163,74,0.12)",border:"1px solid rgba(22,163,74,0.2)",marginBottom:6}}>
              <span style={{fontSize:14}}>➕</span>
              <span style={{fontSize:12,fontWeight:600,color:"#4ade80"}}>Post New Listing</span>
            </div>
            <div onClick={()=>setPage("home")}
              style={{display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:10,cursor:"pointer"}}>
              <span style={{fontSize:14}}>🌐</span>
              <span style={{fontSize:12,color:"rgba(255,255,255,0.45)"}}>View Public Site</span>
            </div>
          </div>
        </div>

        {/* MAIN CONTENT */}
        <div style={{flex:1,overflowX:"hidden",padding:"28px 28px 48px"}}>

          {/* ── OVERVIEW ── */}
          {activeTab==="Overview"&&(
            <div>
              <div style={{marginBottom:24}}>
                <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:800,color:"#0f172a",marginBottom:4}}>
                  Good morning, {(user?.name||agent.name).split(" ")[0]} 👋
                </h1>
                <p style={{color:"#64748b",fontSize:13}}>Here's how your listings are performing today.</p>
              </div>

              {/* KPI cards */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:16,marginBottom:24}}>
                {[
                  {icon:"👁️", label:"Total Views",     value:totalViews.toLocaleString(), sub:"This month",       color:"#3b82f6", bg:"#eff6ff"},
                  {icon:"💬", label:"Enquiries",        value:totalEnq,                    sub:`${unread} unread`, color:"#16a34a", bg:"#f0fdf4"},
                  {icon:"❤️", label:"Saves",            value:totalSaves,                  sub:"Across listings",  color:"#ec4899", bg:"#fdf2f8"},
                  {icon:"🏠", label:"Active Listings",  value:listings.length,             sub:"2 boosted",        color:"#f59e0b", bg:"#fffbeb"},
                ].map(k=>(
                  <div key={k.label} style={{background:"#fff",borderRadius:16,padding:"18px 18px",boxShadow:"0 2px 12px rgba(15,23,42,0.06)"}}>
                    <div style={{width:38,height:38,borderRadius:10,background:k.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,marginBottom:12}}>{k.icon}</div>
                    <div style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#0f172a",lineHeight:1,marginBottom:4}}>{k.value}</div>
                    <div style={{fontSize:12,fontWeight:600,color:"#0f172a",marginBottom:2}}>{k.label}</div>
                    <div style={{fontSize:11,color:"#94a3b8"}}>{k.sub}</div>
                  </div>
                ))}
              </div>

              {/* Bar chart + recent enquiries side by side */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16,marginBottom:16}}>
                {/* Weekly views chart */}
                <div style={{background:"#fff",borderRadius:16,padding:"20px 22px",boxShadow:"0 2px 12px rgba(15,23,42,0.06)"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
                    <div>
                      <div style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Views This Week</div>
                      <div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>Daily listing views</div>
                    </div>
                    <div style={{fontSize:12,fontWeight:700,color:"#16a34a"}}>+18% vs last week</div>
                  </div>
                  <div style={{display:"flex",alignItems:"flex-end",gap:8,height:100}}>
                    {DASH_STATS_WEEKLY.map(d=>(
                      <div key={d.day} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4}}>
                        <div style={{width:"100%",background:"linear-gradient(to top,#16a34a,#4ade80)",borderRadius:"4px 4px 0 0",
                          height:`${(d.views/maxViews)*100}%`,minHeight:4,transition:"height 0.5s ease",position:"relative"}}
                          title={`${d.views} views`}/>
                        <div style={{fontSize:9,color:"#94a3b8",fontWeight:500}}>{d.day}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Enquiries chart */}
                <div style={{background:"#fff",borderRadius:16,padding:"20px 22px",boxShadow:"0 2px 12px rgba(15,23,42,0.06)"}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:18}}>
                    <div>
                      <div style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Enquiries by Property</div>
                      <div style={{fontSize:11,color:"#94a3b8",marginTop:2}}>Messages received</div>
                    </div>
                  </div>
                  {listings.map((l,i)=>{
                    const pct = Math.round((l.enquiries/totalEnq)*100);
                    return(
                      <div key={l.id} style={{marginBottom:12}}>
                        <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:4}}>
                          <span style={{color:"#475569",fontWeight:500,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"70%"}}>{l.title}</span>
                          <span style={{color:"#0f172a",fontWeight:700}}>{l.enquiries}</span>
                        </div>
                        <div style={{height:6,background:"#f1f5f9",borderRadius:100,overflow:"hidden"}}>
                          <div style={{height:"100%",width:pct+"%",background:i===0?"#16a34a":"#4ade80",borderRadius:100,transition:"width 0.6s ease"}}/>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent enquiries */}
              <div style={{background:"#fff",borderRadius:16,padding:"20px 22px",boxShadow:"0 2px 12px rgba(15,23,42,0.06)"}}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
                  <div style={{fontWeight:700,fontSize:14,color:"#0f172a"}}>Recent Enquiries</div>
                  <button onClick={()=>setActiveTab("Enquiries")} style={{background:"none",border:"none",color:"#16a34a",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>View all →</button>
                </div>
                {enquiries.slice(0,3).map(e=>(
                  <div key={e.id} onClick={()=>{markRead(e.id);setActiveTab("Enquiries");}}
                    style={{display:"flex",alignItems:"flex-start",gap:12,padding:"11px 0",borderBottom:"1px solid #f8fafc",cursor:"pointer"}}>
                    <div style={{width:36,height:36,borderRadius:"50%",background:e.read?"#f1f5f9":"#dcfce7",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:13,color:e.read?"#94a3b8":"#16a34a",flexShrink:0}}>
                      {e.from[0]}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:2}}>
                        <span style={{fontWeight:e.read?500:700,fontSize:13,color:"#0f172a"}}>{e.from}</span>
                        {!e.read&&<div style={{width:7,height:7,borderRadius:"50%",background:"#16a34a",flexShrink:0}}/>}
                        <span style={{fontSize:10,color:"#94a3b8",marginLeft:"auto",flexShrink:0}}>{e.time}</span>
                      </div>
                      <div style={{fontSize:11,color:"#64748b",marginBottom:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.property}</div>
                      <div style={{fontSize:12,color:"#94a3b8",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{e.msg}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── MY LISTINGS ── */}
          {activeTab==="My Listings"&&(
            <div>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:22}}>
                <div>
                  <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:3}}>My Listings</h2>
                  <p style={{color:"#64748b",fontSize:13}}>{listings.length} active · 0 pending · 0 expired</p>
                </div>
                <button onClick={()=>setPage("post")}
                  style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"10px 22px",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit",display:"flex",alignItems:"center",gap:6}}>
                  ➕ Add New
                </button>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:14}}>
                {listings.map(l=>(
                  <div key={l.id} style={{background:"#fff",borderRadius:16,overflow:"hidden",boxShadow:"0 2px 12px rgba(15,23,42,0.06)",display:"flex"}}>
                    <div style={{width:170,flexShrink:0,position:"relative",overflow:"hidden"}}>
                      <img src={l.image} alt={l.title} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
                      {l.boosted&&<div style={{position:"absolute",top:8,left:8,background:"linear-gradient(135deg,#f59e0b,#d97706)",color:"#fff",fontSize:9,fontWeight:700,borderRadius:100,padding:"3px 8px",display:"flex",alignItems:"center",gap:3}}>🚀 Boosted</div>}
                    </div>
                    <div style={{flex:1,padding:"16px 18px",display:"flex",flexDirection:"column",justifyContent:"space-between"}}>
                      <div>
                        <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:4}}>
                          <div>
                            <div style={{fontFamily:"'Playfair Display',serif",fontWeight:700,fontSize:15,color:"#0f172a",marginBottom:3}}>{l.title}</div>
                            <div style={{fontSize:12,color:"#64748b"}}>📍 {l.area}, {l.city} · {fmtPrice(l.price,l.type)}</div>
                          </div>
                          <div style={{display:"flex",alignItems:"center",gap:6,background:"#f0fdf4",borderRadius:100,padding:"4px 12px",flexShrink:0}}>
                            <div style={{width:6,height:6,borderRadius:"50%",background:"#16a34a"}}/>
                            <span style={{fontSize:11,fontWeight:600,color:"#16a34a"}}>Active</span>
                          </div>
                        </div>
                      </div>
                      {/* Stats row */}
                      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                        <div style={{display:"flex",gap:16}}>
                          {[{icon:"👁️",v:l.views,l:"views"},{icon:"💬",v:l.enquiries,l:"enquiries"},{icon:"❤️",v:l.saves,l:"saves"}].map(s=>(
                            <div key={s.l} style={{textAlign:"center"}}>
                              <div style={{fontWeight:700,fontSize:15,color:"#0f172a"}}>{s.v}</div>
                              <div style={{fontSize:10,color:"#94a3b8",display:"flex",alignItems:"center",gap:3}}><span>{s.icon}</span>{s.l}</div>
                            </div>
                          ))}
                        </div>
                        <div style={{display:"flex",gap:8}}>
                          <button onClick={()=>setShowBoost(l.id)}
                            style={{padding:"7px 14px",borderRadius:9,border:"1.5px solid",fontSize:11,fontWeight:600,cursor:"pointer",fontFamily:"inherit",
                              borderColor:l.boosted?"#f59e0b":"#e2e8f0",background:l.boosted?"#fffbeb":"#fff",color:l.boosted?"#d97706":"#475569"}}>
                            {l.boosted?"🚀 Boosted":"🚀 Boost"}
                          </button>
                          <button onClick={()=>setEditListing({...l})}
                            style={{padding:"7px 14px",borderRadius:9,border:"1.5px solid #e2e8f0",background:"#fff",fontSize:11,fontWeight:600,cursor:"pointer",color:"#475569",fontFamily:"inherit"}}>
                            ✏️ Edit
                          </button>
                          <button onClick={()=>{ if(window.confirm("Remove this listing?")) deleteListing(l.id); }}
                            style={{padding:"7px 14px",borderRadius:9,border:"1.5px solid #fecaca",background:"#fef2f2",fontSize:11,fontWeight:600,cursor:"pointer",color:"#ef4444",fontFamily:"inherit"}}>
                            🗑️ Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── ENQUIRIES ── */}
          {activeTab==="Enquiries"&&(
            <div>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:22}}>
                <div>
                  <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:3}}>Enquiries</h2>
                  <p style={{color:"#64748b",fontSize:13}}>{enquiries.length} total · <span style={{color:"#16a34a",fontWeight:600}}>{unread} unread</span></p>
                </div>
                {unread>0&&<button onClick={()=>setEnquiries(es=>es.map(e=>({...e,read:true})))}
                  style={{background:"#f0fdf4",color:"#16a34a",border:"1px solid #bbf7d0",borderRadius:10,padding:"8px 16px",fontSize:12,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
                  Mark all read ✓
                </button>}
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:10}}>
                {enquiries.map(e=>(
                  <div key={e.id} onClick={()=>markRead(e.id)}
                    style={{background:"#fff",borderRadius:14,padding:"16px 18px",cursor:"pointer",
                      boxShadow:e.read?"0 1px 6px rgba(15,23,42,0.05)":"0 4px 16px rgba(22,163,74,0.1)",
                      border:e.read?"1px solid #f1f5f9":"1px solid #bbf7d0",
                      transition:"all 0.2s"}}>
                    <div style={{display:"flex",alignItems:"flex-start",gap:12}}>
                      <div style={{width:42,height:42,borderRadius:"50%",
                        background:e.read?"#f1f5f9":"#dcfce7",
                        display:"flex",alignItems:"center",justifyContent:"center",
                        fontWeight:700,fontSize:15,color:e.read?"#94a3b8":"#16a34a",flexShrink:0}}>
                        {e.from[0]}
                      </div>
                      <div style={{flex:1}}>
                        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
                          <span style={{fontWeight:e.read?600:800,fontSize:14,color:"#0f172a"}}>{e.from}</span>
                          {!e.read&&<span style={{background:"#dcfce7",color:"#14532d",fontSize:9,fontWeight:700,borderRadius:100,padding:"2px 8px"}}>NEW</span>}
                          <span style={{background:"#f1f5f9",color:"#64748b",fontSize:10,fontWeight:600,borderRadius:100,padding:"2px 8px"}}>{e.purpose}</span>
                          <span style={{marginLeft:"auto",fontSize:11,color:"#94a3b8"}}>{e.time}</span>
                        </div>
                        <div style={{fontSize:12,color:"#16a34a",fontWeight:600,marginBottom:4}}>Re: {e.property}</div>
                        <div style={{fontSize:13,color:"#475569",lineHeight:1.6,marginBottom:10}}>{e.msg}</div>
                        <div style={{display:"flex",gap:8}}>
                          <a href={"tel:"+e.phone} onClick={ev=>ev.stopPropagation()}
                            style={{display:"inline-flex",alignItems:"center",gap:5,background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:8,padding:"6px 14px",fontSize:11,fontWeight:600,color:"#16a34a",textDecoration:"none"}}>
                            📞 {e.phone}
                          </a>
                          <a href={"https://wa.me/92"+e.phone.replace(/^0/,"").replace(/-/g,"")} target="_blank" rel="noreferrer" onClick={ev=>ev.stopPropagation()}
                            style={{display:"inline-flex",alignItems:"center",gap:5,background:"#dcfce7",border:"1px solid #bbf7d0",borderRadius:8,padding:"6px 14px",fontSize:11,fontWeight:600,color:"#14532d",textDecoration:"none"}}>
                            💬 WhatsApp
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── ANALYTICS ── */}
          {activeTab==="Analytics"&&(
            <div>
              <div style={{marginBottom:22}}>
                <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:3}}>Analytics</h2>
                <p style={{color:"#64748b",fontSize:13}}>Performance data for the last 30 days</p>
              </div>
              {/* Big stats */}
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:22}}>
                {[
                  {label:"Profile Views",   value:"1,248", change:"+23%", up:true, icon:"👁️"},
                  {label:"Search Impressions", value:"8,640", change:"+41%", up:true, icon:"🔍"},
                  {label:"Conversion Rate", value:"4.2%",  change:"-0.3%", up:false, icon:"📊"},
                ].map(s=>(
                  <div key={s.label} style={{background:"#fff",borderRadius:16,padding:"20px",boxShadow:"0 2px 12px rgba(15,23,42,0.06)"}}>
                    <div style={{display:"flex",alignItems:"flex-start",justifyContent:"space-between",marginBottom:12}}>
                      <span style={{fontSize:24}}>{s.icon}</span>
                      <span style={{fontSize:11,fontWeight:700,color:s.up?"#16a34a":"#ef4444",background:s.up?"#dcfce7":"#fee2e2",borderRadius:100,padding:"3px 8px"}}>{s.change}</span>
                    </div>
                    <div style={{fontFamily:"'Playfair Display',serif",fontSize:28,fontWeight:800,color:"#0f172a",marginBottom:4}}>{s.value}</div>
                    <div style={{fontSize:12,color:"#64748b"}}>{s.label}</div>
                  </div>
                ))}
              </div>
              {/* Per-listing table */}
              <div style={{background:"#fff",borderRadius:16,padding:"20px 22px",boxShadow:"0 2px 12px rgba(15,23,42,0.06)"}}>
                <div style={{fontWeight:700,fontSize:14,color:"#0f172a",marginBottom:14}}>Per-Listing Performance</div>
                <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                  <thead>
                    <tr style={{borderBottom:"2px solid #f1f5f9"}}>
                      {["Property","Price","Views","Enquiries","Saves","CTR","Status"].map(h=>(
                        <th key={h} style={{textAlign:"left",padding:"8px 10px",color:"#94a3b8",fontWeight:600,fontSize:11,textTransform:"uppercase",letterSpacing:"0.06em"}}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {listings.map(l=>(
                      <tr key={l.id} style={{borderBottom:"1px solid #f8fafc"}}
                        onMouseEnter={e=>e.currentTarget.style.background="#f8faf8"}
                        onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                        <td style={{padding:"12px 10px"}}>
                          <div style={{fontWeight:600,color:"#0f172a",marginBottom:2}}>{l.title}</div>
                          <div style={{color:"#94a3b8",fontSize:10}}>📍 {l.city}</div>
                        </td>
                        <td style={{padding:"12px 10px",fontWeight:700,color:"#16a34a"}}>{fmtPrice(l.price,l.type)}</td>
                        <td style={{padding:"12px 10px",color:"#0f172a",fontWeight:600}}>{l.views}</td>
                        <td style={{padding:"12px 10px",color:"#0f172a",fontWeight:600}}>{l.enquiries}</td>
                        <td style={{padding:"12px 10px",color:"#0f172a",fontWeight:600}}>{l.saves}</td>
                        <td style={{padding:"12px 10px",color:"#0f172a",fontWeight:600}}>{((l.enquiries/l.views)*100).toFixed(1)}%</td>
                        <td style={{padding:"12px 10px"}}>
                          <span style={{background:l.boosted?"#fffbeb":"#f0fdf4",color:l.boosted?"#d97706":"#16a34a",fontSize:10,fontWeight:700,borderRadius:100,padding:"3px 10px"}}>
                            {l.boosted?"🚀 Boosted":"✅ Active"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── PROFILE ── */}
          {activeTab==="Profile"&&(
            <div style={{maxWidth:640}}>
              <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:20}}>Public Profile</h2>
              <div style={{background:"#fff",borderRadius:16,overflow:"hidden",boxShadow:"0 2px 12px rgba(15,23,42,0.06)",marginBottom:16}}>
                <div style={{height:90,background:`linear-gradient(135deg,${agent.avatarBg},${agent.avatarBg}88)`,position:"relative"}}>
                  <div style={{position:"absolute",bottom:-28,left:22}}>
                    <div style={{width:56,height:56,borderRadius:"50%",background:agent.avatarBg,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:800,color:"#fff",border:"3px solid #fff"}}>
                      {agent.avatar}
                    </div>
                  </div>
                  <div style={{position:"absolute",bottom:10,right:14,background:"rgba(255,255,255,0.9)",borderRadius:8,padding:"4px 12px",fontSize:11,fontWeight:700,color:"#14532d",display:"flex",alignItems:"center",gap:4}}>
                    <svg width="10" height="10" fill="#16a34a" viewBox="0 0 24 24"><path d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0 1 12 2.944a11.955 11.955 0 0 1-8.618 3.04A12.02 12.02 0 0 0 3 9c0 5.591 3.824 10.29 9 11.622C17.176 19.29 21 14.591 21 9c0-1.072-.145-2.112-.382-3.016z"/></svg>
                    Verified
                  </div>
                </div>
                <div style={{padding:"38px 22px 22px"}}>
                  {[["Full Name","name",agent.name],["Title","title",agent.title],["Agency","agency",agent.agency],["Phone","phone",agent.phone],["Email","email",agent.email],["City","city",agent.city],["Areas Covered","area",agent.area]].map(([l,k,v])=>(
                    <div key={k} style={{marginBottom:14}}>
                      <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>{l}</div>
                      <input defaultValue={v}
                        style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"9px 13px",fontSize:13,color:"#0f172a",outline:"none",boxSizing:"border-box",fontFamily:"inherit",background:"#fafafa"}}
                        onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                    </div>
                  ))}
                  <div style={{marginBottom:16}}>
                    <div style={{fontSize:10,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:5}}>Bio</div>
                    <textarea defaultValue={agent.bio} rows={4}
                      style={{width:"100%",border:"1.5px solid #e2e8f0",borderRadius:10,padding:"9px 13px",fontSize:13,color:"#0f172a",outline:"none",resize:"none",boxSizing:"border-box",fontFamily:"inherit",background:"#fafafa"}}
                      onFocus={e=>e.target.style.borderColor="#16a34a"} onBlur={e=>e.target.style.borderColor="#e2e8f0"}/>
                  </div>
                  <button onClick={()=>notify("Profile updated successfully!")}
                    style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:12,padding:"11px 28px",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                    Save Changes
                  </button>
                </div>
              </div>
              <button onClick={()=>setPage("agentprofile")}
                style={{background:"#fff",border:"1.5px solid #e2e8f0",color:"#475569",borderRadius:12,padding:"10px 20px",fontSize:13,fontWeight:600,cursor:"pointer",fontFamily:"inherit"}}>
                👁️ Preview Public Profile →
              </button>
            </div>
          )}

          {/* ── SETTINGS ── */}
          {activeTab==="Settings"&&(
            <div style={{maxWidth:600}}>
              <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:800,color:"#0f172a",marginBottom:20}}>Settings</h2>
              {[
                {title:"Notifications",items:[
                  {label:"Email me on new enquiry",      k:"emailEnq",   def:true},
                  {label:"SMS alert on new enquiry",     k:"smsEnq",     def:true},
                  {label:"Weekly performance digest",    k:"weeklyEmail",def:true},
                  {label:"Listing expiry reminders",     k:"expiryAlert",def:false},
                ]},
                {title:"Privacy",items:[
                  {label:"Show phone number publicly",   k:"showPhone",  def:true},
                  {label:"Show email publicly",          k:"showEmail",  def:false},
                  {label:"Allow direct WhatsApp contact",k:"showWA",     def:true},
                ]},
                {title:"Subscription",items:[]},
              ].map(section=>(
                <div key={section.title} style={{background:"#fff",borderRadius:16,padding:"18px 20px",marginBottom:14,boxShadow:"0 2px 10px rgba(15,23,42,0.05)"}}>
                  <div style={{fontWeight:700,fontSize:14,color:"#0f172a",marginBottom:section.items.length?14:0}}>{section.title}</div>
                  {section.title==="Subscription"?(
                    <div>
                      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:12}}>
                        {[{plan:"Free",price:"PKR 0",features:["1 listing","Basic visibility"],active:false},
                          {plan:"Pro",price:"PKR 5,000/mo",features:["Unlimited listings","Featured badge","Priority search"],active:true},
                          {plan:"Elite",price:"PKR 10,000/mo",features:["Everything in Pro","Analytics","Verified badge"],active:false}].map(p=>(
                          <div key={p.plan} style={{borderRadius:12,padding:"14px 12px",border:"1.5px solid",borderColor:p.active?"#16a34a":"#e2e8f0",background:p.active?"#f0fdf4":"#fafafa",position:"relative"}}>
                            {p.active&&<div style={{position:"absolute",top:-8,left:"50%",transform:"translateX(-50%)",background:"#16a34a",color:"#fff",fontSize:8,fontWeight:700,borderRadius:100,padding:"2px 8px"}}>Current</div>}
                            <div style={{fontWeight:700,fontSize:13,color:"#0f172a",marginBottom:2}}>{p.plan}</div>
                            <div style={{fontSize:12,fontWeight:700,color:"#16a34a",marginBottom:8}}>{p.price}</div>
                            {p.features.map(f=><div key={f} style={{fontSize:10,color:"#64748b",marginBottom:3}}>✓ {f}</div>)}
                          </div>
                        ))}
                      </div>
                      <button onClick={()=>notify("Redirecting to payment… (JazzCash/Easypaisa)","info")}
                        style={{background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",borderRadius:10,padding:"9px 20px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                        Upgrade Plan →
                      </button>
                    </div>
                  ):section.items.map(item=>(
                    <ToggleRow key={item.k} label={item.label} defaultVal={item.def} onToggle={()=>notify("Preference saved.")}/>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, defaultVal, onToggle }) {
  const [on, setOn] = useState(defaultVal);
  return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"9px 0",borderBottom:"1px solid #f8fafc"}}>
      <span style={{fontSize:13,color:"#475569"}}>{label}</span>
      <div onClick={()=>{setOn(o=>!o);onToggle();}} style={{width:40,height:22,borderRadius:100,position:"relative",cursor:"pointer",transition:"background 0.25s",background:on?"#16a34a":"#cbd5e1"}}>
        <div style={{position:"absolute",top:3,left:on?20:3,width:16,height:16,borderRadius:"50%",background:"#fff",boxShadow:"0 1px 4px rgba(0,0,0,0.2)",transition:"left 0.25s"}}/>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// AUTH PAGE — LOGIN / SIGN UP
// ═══════════════════════════════════════════════════════════
function AuthPage({ setPage, setUser }) {
  const [mode,       setMode]       = useState("login"); // "login" | "signup" | "forgot"
  const [loading,    setLoading]    = useState(false);
  const [done,       setDone]       = useState(false);   // forgot password sent
  const [showPass,   setShowPass]   = useState(false);
  const [error,      setError]      = useState("");
  const [form, setForm] = useState({
    name:"", email:"", phone:"", password:"", confirm:"", accountTypes:[]
  });
  const set = (k,v) => { setForm(f=>({...f,[k]:v})); setError(""); };
  const toggleRole = r => setForm(f=>({...f, accountTypes: f.accountTypes.includes(r) ? f.accountTypes.filter(x=>x!==r) : [...f.accountTypes, r]}));

  function handleSubmit() {
    setError("");
    if(mode==="signup") {
      if(!form.name.trim())         return setError("Please enter your full name.");
      if(!form.email.includes("@")) return setError("Please enter a valid email.");
      if(form.password.length < 6)  return setError("Password must be at least 6 characters.");
      if(form.password !== form.confirm) return setError("Passwords do not match.");
    }
    if(mode==="login") {
      if(!form.email.includes("@")) return setError("Please enter a valid email.");
      if(!form.password)            return setError("Please enter your password.");
    }
    if(mode==="forgot") {
      if(!form.email.includes("@")) return setError("Please enter a valid email.");
      setLoading(true);
      setTimeout(()=>{ setLoading(false); setDone(true); }, 1400);
      return;
    }
    setLoading(true);
    if(mode==="signup") {
      // Save new user to Supabase
      db.insertUser({
        name:  form.name,
        email: form.email,
        phone: form.phone || null,
        roles: form.accountTypes.length > 0 ? form.accountTypes.join(",") : "buyer",
      }).then(result => {
        console.log("User saved:", result);
      }).catch(err => {
        console.error("User save failed:", err);
      }).finally(()=>{
        setLoading(false);
        setUser({ name: form.name, email: form.email, roles: form.accountTypes });
        setPage("home");
      });
    } else {
      // Login — just simulate for now (real auth needs Supabase Auth setup)
      setTimeout(()=>{
        setLoading(false);
        setUser({ name: "Ahmed Khan", email: form.email, roles: [] });
        setPage("home");
      }, 1200);
    }
  }

  const [socialLoading, setSocialLoading] = useState(""); // "Google" | "Facebook" | ""

  function handleSocialLogin(provider) {
    setSocialLoading(provider);
    // Simulate OAuth handshake delay
    const fakeProfiles = {
      Google:   { name:"Ali Hassan",     email:"ali.hassan@gmail.com",   roles:["buyer"] },
      Facebook: { name:"Sara Chaudhry",  email:"sara.ch@hotmail.com",    roles:["buyer","renter"] },
    };
    setTimeout(()=>{
      setSocialLoading("");
      setUser(fakeProfiles[provider]);
      setPage("home");
    }, 1800);
  }

  return (
    <div style={{minHeight:"100vh",display:"grid",gridTemplateColumns:"1fr 1fr",fontFamily:"'Jost',sans-serif"}}>

      {/* LEFT PANEL — decorative */}
      <div style={{background:"linear-gradient(160deg,#064e3b 0%,#0f172a 60%,#0a2540 100%)",
        display:"flex",flexDirection:"column",justifyContent:"space-between",padding:"48px 52px",
        position:"relative",overflow:"hidden"}}>
        {/* Dot grid */}
        <div style={{position:"absolute",inset:0,opacity:0.07,backgroundImage:"radial-gradient(circle,#4ade80 1px,transparent 1px)",backgroundSize:"26px 26px"}}/>
        {/* Glow */}
        <div style={{position:"absolute",top:-100,right:-80,width:400,height:400,borderRadius:"50%",background:"radial-gradient(circle,rgba(22,163,74,0.2),transparent 70%)"}}/>
        <div style={{position:"absolute",bottom:-60,left:-60,width:300,height:300,borderRadius:"50%",background:"radial-gradient(circle,rgba(96,165,250,0.1),transparent 70%)"}}/>

        {/* Logo */}
        <div onClick={()=>setPage("home")}
          style={{position:"relative",fontFamily:"'Playfair Display',serif",fontWeight:800,fontSize:26,color:"#fff",cursor:"pointer",userSelect:"none",zIndex:1}}>
          <span style={{color:"#4ade80"}}>Aashi</span>ana
        </div>

        {/* Centre content */}
        <div style={{position:"relative",zIndex:1}}>
          <div style={{display:"inline-flex",alignItems:"center",gap:8,background:"rgba(74,222,128,0.12)",border:"1px solid rgba(74,222,128,0.3)",borderRadius:100,padding:"5px 16px",marginBottom:20}}>
            <div style={{width:7,height:7,borderRadius:"50%",background:"#4ade80",animation:"pulse 2s infinite"}}/>
            <span style={{fontSize:11,fontWeight:700,color:"#4ade80",letterSpacing:"0.1em",textTransform:"uppercase"}}>Pakistan's #1 Platform</span>
          </div>
          <h2 style={{fontFamily:"'Playfair Display',serif",fontSize:"clamp(26px,3vw,42px)",fontWeight:800,color:"#fff",lineHeight:1.18,marginBottom:18,letterSpacing:"-0.5px"}}>
            Your Dream Home<br/>Starts Here
          </h2>
          <p style={{color:"rgba(255,255,255,0.55)",fontSize:14,lineHeight:1.8,maxWidth:380,marginBottom:36}}>
            Join over 75,000 Pakistanis who've found their perfect property through Aashiana.
          </p>
          {/* Feature pills */}
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            {[
              {icon:"🏠","text":"38,000+ verified listings across Pakistan"},
              {icon:"✅","text":"All agents background-checked & verified"},
              {icon:"🔒","text":"Secure, private, and 100% free to use"},
              {icon:"📍","text":"Properties in 120+ cities & societies"},
            ].map(f=>(
              <div key={f.text} style={{display:"flex",alignItems:"center",gap:12}}>
                <div style={{width:36,height:36,borderRadius:10,background:"rgba(74,222,128,0.12)",
                  border:"1px solid rgba(74,222,128,0.2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0}}>
                  {f.icon}
                </div>
                <span style={{color:"rgba(255,255,255,0.7)",fontSize:13}}>{f.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Testimonial */}
        <div style={{position:"relative",zIndex:1,background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:16,padding:"16px 18px"}}>
          <p style={{color:"rgba(255,255,255,0.75)",fontSize:13,lineHeight:1.7,marginBottom:10,fontStyle:"italic"}}>
            "Found our dream house in DHA Phase 6 within a week. The verified listings saved us so much time!"
          </p>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:32,height:32,borderRadius:"50%",background:"linear-gradient(135deg,#16a34a,#15803d)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:"#fff"}}>FA</div>
            <div>
              <div style={{fontSize:12,fontWeight:600,color:"#fff"}}>Fatima Akhtar</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.45)"}}>Lahore · Bought Jan 2025</div>
            </div>
            <div style={{marginLeft:"auto",color:"#fbbf24",fontSize:13}}>★★★★★</div>
          </div>
        </div>
      </div>

      {/* RIGHT PANEL — form */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",background:"#fafaf8",padding:"40px 32px"}}>
        <div style={{width:"100%",maxWidth:420}}>

          {/* Mode tabs */}
          {mode!=="forgot"&&(
            <div style={{display:"flex",background:"#f1f5f1",borderRadius:12,padding:4,marginBottom:28}}>
              {[["login","Sign In"],["signup","Create Account"]].map(([m,l])=>(
                <button key={m} onClick={()=>{setMode(m);setError("");setForm({name:"",email:"",phone:"",password:"",confirm:"",accountTypes:[]});}}
                  style={{flex:1,padding:"9px 0",borderRadius:9,fontSize:13,fontWeight:600,cursor:"pointer",border:"none",fontFamily:"inherit",
                    background:mode===m?"#fff":"transparent",
                    color:mode===m?"#0f172a":"#94a3b8",
                    boxShadow:mode===m?"0 2px 8px rgba(15,23,42,0.08)":"none",transition:"all 0.2s"}}>
                  {l}
                </button>
              ))}
            </div>
          )}

          {/* Heading */}
          <div style={{marginBottom:24}}>
            <h1 style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#0f172a",marginBottom:6}}>
              {mode==="login"?"Welcome back 👋":mode==="signup"?"Create your account ✨":"Reset password 🔑"}
            </h1>
            <p style={{color:"#94a3b8",fontSize:13}}>
              {mode==="login"?"Sign in to access your saved properties and listings.":
               mode==="signup"?"Join free and start browsing 38,000+ properties.":
               "Enter your email and we'll send a reset link."}
            </p>
          </div>

          {/* Forgot-done state */}
          {mode==="forgot"&&done ? (
            <div style={{textAlign:"center",padding:"20px 0"}}>
              <div style={{fontSize:48,marginBottom:12}}>📧</div>
              <h3 style={{fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:700,color:"#0f172a",marginBottom:8}}>Check your email</h3>
              <p style={{color:"#64748b",fontSize:13,lineHeight:1.7,marginBottom:22}}>
                We've sent a password reset link to <strong>{form.email}</strong>. Check your inbox (and spam folder).
              </p>
              <button onClick={()=>{setMode("login");setDone(false);}} style={{background:"#16a34a",color:"#fff",border:"none",borderRadius:12,padding:"11px 28px",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>
                Back to Sign In
              </button>
            </div>
          ) : (
            <>
              {/* Account type selector (signup only) */}
              {mode==="signup"&&(
                <div style={{marginBottom:18}}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                    <div style={{fontSize:11,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em"}}>I am a <span style={{color:"#94a3b8",fontWeight:400,textTransform:"none",letterSpacing:0}}>(select all that apply)</span></div>
                    {form.accountTypes.length>0&&(
                      <span style={{fontSize:10,color:"#16a34a",fontWeight:600}}>{form.accountTypes.length} selected ✓</span>
                    )}
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
                    {[{v:"buyer",l:"Buyer",i:"🏠",sub:"Looking to buy"},{v:"renter",l:"Renter",i:"🔑",sub:"Looking to rent"},{v:"seller",l:"Seller",i:"📋",sub:"Have property to sell"}].map(t=>{
                      const active = form.accountTypes.includes(t.v);
                      return(
                        <button key={t.v} onClick={()=>toggleRole(t.v)}
                          style={{padding:"12px 6px 10px",borderRadius:12,border:"1.5px solid",fontFamily:"inherit",cursor:"pointer",textAlign:"center",position:"relative",transition:"all 0.18s",
                            borderColor:active?"#16a34a":"#e2e8f0",
                            background:active?"#f0fdf4":"#fafafa",
                            boxShadow:active?"0 0 0 3px rgba(22,163,74,0.12)":"none"}}>
                          {active&&(
                            <div style={{position:"absolute",top:6,right:8,width:16,height:16,borderRadius:"50%",background:"#16a34a",display:"flex",alignItems:"center",justifyContent:"center"}}>
                              <svg width="9" height="9" fill="none" stroke="#fff" strokeWidth="3" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>
                            </div>
                          )}
                          <div style={{fontSize:22,marginBottom:4}}>{t.i}</div>
                          <div style={{fontSize:12,fontWeight:700,color:active?"#14532d":"#475569",marginBottom:2}}>{t.l}</div>
                          <div style={{fontSize:9,color:active?"#4ade80":"#94a3b8",lineHeight:1.3}}>{t.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                  {/* Role summary pill */}
                  {form.accountTypes.length>0&&(
                    <div style={{marginTop:10,display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
                      <span style={{fontSize:11,color:"#64748b"}}>Your roles:</span>
                      {form.accountTypes.map(r=>(
                        <span key={r} style={{background:"#dcfce7",color:"#14532d",fontSize:10,fontWeight:700,borderRadius:100,padding:"3px 10px",display:"flex",alignItems:"center",gap:4}}>
                          {{buyer:"🏠",renter:"🔑",seller:"📋"}[r]} {r.charAt(0).toUpperCase()+r.slice(1)}
                          <span onClick={()=>toggleRole(r)} style={{cursor:"pointer",marginLeft:2,opacity:0.6,fontWeight:900}}>×</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Social login */}
              {mode!=="forgot"&&(
                <div style={{marginBottom:18}}>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    {[
                      {label:"Google",   bg:"#fff",     border:"#e2e8f0", color:"#3c4043", hoverBorder:"#4285f4", hoverColor:"#4285f4",
                        icon:<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#4285F4" d="M44.5 20H24v8.5h11.8C34.7 33.9 29.8 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 12.9 3 4 11.9 4 23s8.9 20 20 20c11 0 19.7-7.9 19.7-20 0-1.3-.1-2.7-.2-3z"/><path fill="#34A853" d="M6.3 14.7l7 5.1C15 16.2 19.2 13 24 13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 5.1 29.6 3 24 3 16.3 3 9.7 7.9 6.3 14.7z"/><path fill="#FBBC05" d="M24 43c5.6 0 10.6-1.9 14.5-5.1l-6.7-5.5C29.7 34.5 27 35.5 24 35.5c-5.7 0-10.6-3.9-12.3-9.2l-7 5.4C8.1 39.3 15.5 43 24 43z"/><path fill="#EA4335" d="M44.5 20H24v8.5h11.8c-.8 2.7-2.6 4.9-5 6.4l6.7 5.5C41.5 36.4 44.5 30.2 44.5 23c0-1-.1-2-.2-3z"/></svg>},
                      {label:"Facebook", bg:"#1877f2",  border:"#1877f2", color:"#fff",    hoverBorder:"#0c5fcd", hoverColor:"#fff",
                        icon:<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>},
                    ].map(s=>{
                      const isLoading = socialLoading===s.label;
                      return(
                        <button key={s.label} onClick={()=>!socialLoading&&handleSocialLogin(s.label)}
                          disabled={!!socialLoading}
                          style={{display:"flex",alignItems:"center",justifyContent:"center",gap:9,
                            background:s.bg,border:"1.5px solid "+s.border,borderRadius:11,padding:"11px 0",
                            fontSize:13,fontWeight:600,cursor:socialLoading?"not-allowed":"pointer",
                            color:s.color,transition:"all 0.18s",fontFamily:"inherit",
                            opacity:socialLoading&&!isLoading?0.5:1,
                            boxShadow:s.label==="Google"?"0 1px 4px rgba(0,0,0,0.08)":"none"}}
                          onMouseEnter={e=>{ if(!socialLoading){e.currentTarget.style.borderColor=s.hoverBorder;e.currentTarget.style.transform="translateY(-1px)";e.currentTarget.style.boxShadow="0 4px 12px rgba(0,0,0,0.1)";}}}
                          onMouseLeave={e=>{ e.currentTarget.style.borderColor=s.border;e.currentTarget.style.transform="translateY(0)";e.currentTarget.style.boxShadow=s.label==="Google"?"0 1px 4px rgba(0,0,0,0.08)":"none";}}>
                          {isLoading
                            ? <span style={{width:16,height:16,border:"2px solid "+(s.label==="Google"?"rgba(60,64,67,0.3)":"rgba(255,255,255,0.4)"),borderTopColor:s.label==="Google"?"#4285f4":"#fff",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}}/>
                            : s.icon}
                          {isLoading ? "Connecting…" : `Continue with ${s.label}`}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:10,margin:"16px 0 0"}}>
                    <div style={{flex:1,height:1,background:"#e2e8f0"}}/>
                    <span style={{fontSize:11,color:"#94a3b8",fontWeight:500}}>or continue with email</span>
                    <div style={{flex:1,height:1,background:"#e2e8f0"}}/>
                  </div>
                </div>
              )}

              {/* Fields */}
              <div style={{marginTop:16}}>
                {[
                  mode==="signup" && {label:"Full Name *",      k:"name",     type:"text",     ph:"Muhammad Ali Khan",   icon:"👤"},
                  {label:"Email Address *",                      k:"email",    type:"email",    ph:"you@example.com",     icon:"✉️"},
                  mode==="signup" && {label:"Phone Number",      k:"phone",    type:"tel",      ph:"03XX-XXXXXXX",        icon:"📞"},
                  mode!=="forgot" && {label:"Password *",        k:"password", type:"password", ph:mode==="signup"?"Min. 6 characters":"Your password", icon:"🔒", isPass:true},
                  mode==="signup" && {label:"Confirm Password *",k:"confirm",  type:"password", ph:"Re-enter password",   icon:"🔒"},
                ].filter(Boolean).map(f=>(
                  <div key={f.k} style={{marginBottom:16}}>
                    <div style={{fontSize:11,fontWeight:700,color:"#475569",textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>{f.label}</div>
                    <div style={{position:"relative"}}>
                      <span style={{position:"absolute",left:13,top:"50%",transform:"translateY(-50%)",fontSize:15,pointerEvents:"none"}}>{f.icon}</span>
                      <input
                        type={f.isPass?(showPass?"text":"password"):(f.type||"text")}
                        value={form[f.k]}
                        placeholder={f.ph||""}
                        onChange={e=>set(f.k,e.target.value)}
                        onKeyDown={e=>e.key==="Enter"&&handleSubmit()}
                        className="auth-input"
                        style={{width:"100%",border:"1.5px solid "+(error?"#fca5a5":"#e2e8f0"),
                          borderRadius:12,padding:"11px 40px 11px 40px",
                          fontSize:13,color:"#0f172a",boxSizing:"border-box",
                          fontFamily:"inherit",background:"#fafafa",transition:"border-color 0.2s",outline:"none"}}/>
                      {f.isPass&&(
                        <button onClick={()=>setShowPass(s=>!s)} type="button"
                          style={{position:"absolute",right:12,top:"50%",transform:"translateY(-50%)",
                            background:"none",border:"none",cursor:"pointer",fontSize:14,color:"#94a3b8",padding:2}}>
                          {showPass?"🙈":"👁️"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}</div>

              {/* Forgot link */}
              {mode==="login"&&(
                <div style={{textAlign:"right",marginTop:-6,marginBottom:16}}>
                  <span onClick={()=>{setMode("forgot");setError("");}} style={{fontSize:12,color:"#16a34a",fontWeight:600,cursor:"pointer"}}>
                    Forgot password?
                  </span>
                </div>
              )}

              {/* Error */}
              {error&&(
                <div style={{background:"#fef2f2",border:"1px solid #fecaca",borderRadius:10,padding:"10px 14px",fontSize:12,color:"#b91c1c",marginBottom:14,display:"flex",alignItems:"center",gap:7}}>
                  ⚠️ {error}
                </div>
              )}

              {/* CTA button */}
              <button onClick={handleSubmit} disabled={loading}
                style={{width:"100%",background:"linear-gradient(135deg,#16a34a,#15803d)",color:"#fff",border:"none",
                  borderRadius:12,padding:"13px 0",fontSize:14,fontWeight:700,cursor:loading?"not-allowed":"pointer",
                  display:"flex",alignItems:"center",justifyContent:"center",gap:8,fontFamily:"inherit",
                  boxShadow:"0 4px 16px rgba(22,163,74,0.3)",opacity:loading?0.8:1,transition:"opacity 0.2s"}}>
                {loading ? (
                  <><span style={{width:16,height:16,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}}/>
                  {mode==="login"?"Signing in…":mode==="signup"?"Creating account…":"Sending link…"}</>
                ) : (
                  mode==="login"?"Sign In →":mode==="signup"?"Create Free Account →":"Send Reset Link →"
                )}
              </button>

              {/* Switch mode */}
              <p style={{textAlign:"center",fontSize:12,color:"#94a3b8",marginTop:18}}>
                {mode==="login"?(
                  <>Don't have an account?{" "}<span onClick={()=>{setMode("signup");setError("");}} style={{color:"#16a34a",fontWeight:700,cursor:"pointer"}}>Sign up free</span></>
                ):mode==="signup"?(
                  <>Already have an account?{" "}<span onClick={()=>{setMode("login");setError("");}} style={{color:"#16a34a",fontWeight:700,cursor:"pointer"}}>Sign in</span></>
                ):(
                  <><span onClick={()=>{setMode("login");setError("");}} style={{color:"#16a34a",fontWeight:700,cursor:"pointer"}}>← Back to Sign In</span></>
                )}
              </p>

              {mode==="signup"&&(
                <p style={{textAlign:"center",fontSize:11,color:"#cbd5e1",marginTop:12,lineHeight:1.6}}>
                  By creating an account you agree to our{" "}
                  <a href="#" style={{color:"#94a3b8"}}>Terms of Service</a> and{" "}
                  <a href="#" style={{color:"#94a3b8"}}>Privacy Policy</a>.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// ROOT APP
// ═══════════════════════════════════════════════════════════
export default function App() {
  const [page, setPage]               = useState("home");
  const [detailId, setDetailId]       = useState(null);
  const [agentId, setAgentId]         = useState(null);
  const [scrolled, setScrolled]       = useState(false);
  const [user, setUser]               = useState(null);
  const [listingFilter, setListingFilter] = useState("All");

  useEffect(()=>{
    window.scrollTo(0,0);
  },[page]);

  useEffect(()=>{
    const onScroll=()=>setScrolled(window.scrollY>40);
    window.addEventListener("scroll",onScroll);
    return()=>window.removeEventListener("scroll",onScroll);
  },[]);

  // Auth page has its own full-screen layout — no Navbar/Footer
  if(page==="auth") return (
    <div style={{fontFamily:"'Jost',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Jost:wght@300;400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
        input::placeholder{color:#94a3b8;}
        input,textarea,select,button{font-family:'Jost',sans-serif;}
        select{appearance:none;}
        .auth-input:focus{border-color:#16a34a !important;}
      `}</style>
      <AuthPage setPage={setPage} setUser={setUser}/>
    </div>
  );

  return (
    <div style={{fontFamily:"'Jost',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Jost:wght@300;400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        .ht{animation:ht 0.9s cubic-bezier(0.22,1,0.36,1) both;}
        @keyframes ht{from{opacity:0;transform:translateY(36px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
        input::placeholder{color:#94a3b8;}
        input:focus,textarea:focus,select:focus{outline:none;}
        input,textarea,select,button{font-family:'Jost',sans-serif;}
        select{appearance:none;}
        ::-webkit-scrollbar{width:5px}
        ::-webkit-scrollbar-thumb{background:#d1fae5;border-radius:3px}
        a{font-family:'Jost',sans-serif;}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:0;height:0;}
      `}</style>

      <Navbar page={page} setPage={setPage} scrolled={scrolled} user={user} setUser={setUser} setListingFilter={setListingFilter}/>

      {page==="home"         && <HomePage         setPage={setPage} setDetailId={setDetailId} setListingFilter={setListingFilter}/>}
      {page==="listings"     && <ListingsPage     setPage={setPage} setDetailId={setDetailId} initialFilter={listingFilter}/>}
      {page==="detail"       && <DetailPage       setPage={setPage} detailId={detailId}/>}
      {page==="post"         && (user ? <PostPropertyPage setPage={setPage}/> : <LoginGuard setPage={setPage}/>)}
      {page==="agents"       && <AgentsPage       setPage={setPage} setAgentId={setAgentId}/>}
      {page==="agentprofile" && <AgentProfilePage setPage={setPage} agentId={agentId} setDetailId={setDetailId}/>}
      {page==="dashboard"    && <AgentDashboard   setPage={setPage} user={user} setDetailId={setDetailId}/>}

      {page!=="post" && <Footer setPage={setPage}/>}
    </div>
  );
}
