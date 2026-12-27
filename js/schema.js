'use strict';
/* Survey content: every list, question and platform the walk uses.
   Field keys (k) are saved inside walks, so change labels freely but never rename a key. */
const DEFAULT_ICP=['Commercial/Industrial','Healthcare/Dental','Education/Non-Profit','Hospitality/Multi-Unit','Franchise/Multi-Location'];
const LISTS={
 icpCat:DEFAULT_ICP.slice(),
 cities:['Fayetteville','Kinston','Jacksonville','Wilmington']
};

/* ---- CCTV platform-fit questions: each answer adds points to a platform ----
   num: the rep types a number, and the third part of an answer is the highest number it covers.
   multi: the rep can pick more than one answer. why: how a Yes reads in the report. */
const PFQ_PLATS=[['ee','Eagle Eye Cloud'],['ac','Alarm.com Cloud'],['hw','Hanwha NVR On-Prem'],['hy','Hybrid']];
const PFQ=[
 {k:'q_sites',l:'How many locations need cameras?',num:'locations',a:[
  ['One',{hw:2,ac:1},1],['2–5',{ee:2,hy:1,ac:1},5],['6 or more',{ee:3,hy:2},Infinity]]},
 {k:'q_count',l:'About how many cameras in total?',num:'cameras',a:[
  ['1–16',{ac:2,ee:1,hw:1},16],['17–32',{ee:1,ac:1,hw:2,hy:1},32],['33–64',{hw:2,hy:2,ee:1},64],['65 or more',{hw:3,hy:2},Infinity]]},
 {k:'q_view',l:'Who needs to watch the cameras?',multi:1,a:[
  ['Owner on a phone',{ee:2,ac:2}],['Manager on site',{hw:2}],['Several managers or corporate, many sites',{ee:3,hy:1}],['Guard or monitoring station',{hw:2,hy:2}]]},
 {k:'q_it',l:'Who handles IT at this business?',a:[
  ['No one',{ee:2,ac:2}],['Outside IT vendor',{ee:1,hy:1,hw:1}],['In-house IT staff',{hw:3,hy:1}]]},
 {k:'q_net',l:'How good is the internet at the site?',a:[
  ['Fast and steady (2+ Mbps upload per camera)',{ee:2,ac:2,hy:1}],['Limited or shared',{hy:2,hw:1}],['Poor or none',{hw:4}]]},
 {k:'q_pay',l:'How do they want to pay?',a:[
  ['Monthly fee is fine',{ee:2,ac:2}],['One-time purchase',{hw:3}],['No preference',{hy:1}]]},
 {k:'q_priv',l:'Must footage stay on site (privacy or policy)?',why:'Footage must stay on site',a:[
  ['Yes',{hw:3,hy:1,ee:-2,ac:-2}],['No',{ee:1,ac:1}]]},
 {k:'retention',l:'How many days of footage must be kept?',num:'days of footage',a:[
  ['30 or fewer',{ee:1,ac:1,hw:1},30],['31–90',{hw:2,hy:2},90],['More than 90',{hw:3,hy:1,ee:-1},Infinity]]},
 {k:'q_acom',l:'Do they already use Alarm.com for alarm or access?',why:'Already uses Alarm.com',a:[
  ['Yes',{ac:4}],['No',{}]]},
 {k:'q_reuse',showIf:'pv_current=CCTV / cameras',l:'Are there cameras or cabling to reuse?',a:[
  ['Yes, IP cameras and good cable',{hw:2,hy:2}],['Old analog system',{hw:1,hy:1}],['No, all new',{}]]}
];
/* =============== CHECKLIST SCHEMA =============== */
const SITE=[
 {t:'Site Details',f:[
  {k:'site_date',l:'Date of Walk',t:'date'},{k:'site_rep',l:'Sales Rep',t:'text'},
  {k:'site_btype',l:'Building type',t:'text'},
  {k:'site_sqft',l:'Square Footage',t:'num'},{k:'site_floors',l:'Floors',t:'num'},
  {k:'site_it',l:'IT contact',t:'text',hint:'name and phone'},
  {k:'site_salt',l:'Near salt water?',t:'toggle',hint:'needs corrosion-resistant housings'},
  {k:'site_compliance',l:'Compliance rules that apply',t:'multi',o:['NFPA 72','HIPAA','DEA','OSHA','PCI','CJIS','NDAA / federal work','Franchise brand standard','Insurance carrier','Other']}
 ]},
 {t:'Service & Recurring Revenue',f:[
  {k:'svc_rmr',l:'Monthly service or monitoring to offer',t:'text',hint:'include on every job over $3K'},
  {k:'svc_tier',l:'Service agreement tier',t:'sel',o:['Essential','Preferred','Complete']},
  {k:'svc_admin',l:'Who will run the system day to day?',t:'text'},
  {k:'svc_comfort',l:'Their technical comfort',t:'sel',o:['High','Medium','None']}
 ]},
 {t:'Site Photos',f:[
  {k:'site_photos',l:'Exterior, panels, problem areas',t:'photos',hint:'tap to shoot or attach'}
 ]}
];
const propNotes=(p,plats)=>[
 {k:p+'_projtype',l:'Project Type',t:'radio',o:['New Install','Retrofit / Upgrade','Takeover']},
 {k:p+'_platform',l:'Recommended Platform',t:'sel',o:plats,req:1},
 {k:p+'_notes',l:'Notes',t:'area'}
];
const SCHEMA={
 fire:{name:'Fire Alarm',icon:'fire',plats:['Edwards EST','Fire-Lite by Honeywell','Other'],
  count:{type:'sum',keys:['fire_nSmoke','fire_nHeat','fire_nDuct','fire_nPull','fire_nHS'],unit:'devices'},
  sections:[
   {t:'Current System',cur:1,f:[
    {k:'pv_current',l:'There is a fire alarm system now',t:'cur',x:'Fire alarm'},
    {k:'fire_panelmfr',l:'Current platform / panel brand',t:'text',showIf:'pv_current=Fire alarm'},
    {k:'fire_model',l:'Model #',t:'text',showIf:'pv_current=Fire alarm'},
    {k:'fire_type',l:'System type',t:'sel',o:['Addressable','Conventional','Hybrid','Unknown'],showIf:'pv_current=Fire alarm'},
    {k:'fire_age',l:'Panel Age (approx)',t:'text',showIf:'pv_current=Fire alarm'},
    {k:'fire_lastinsp',l:'Last Inspection Date',t:'date',showIf:'pv_current=Fire alarm'},
    {k:'fire_inspresult',l:'Inspection Result',t:'sel',o:['','Passed','Failed','Deficiencies noted'],showIf:'pv_current=Fire alarm'},
    {k:'fire_inspco',l:'Inspecting Company',t:'text',showIf:'pv_current=Fire alarm'},
    {k:'fire_violations',l:'Outstanding violations / deficiencies',t:'area',hint:'pain signal',showIf:'pv_current=Fire alarm'},
    {k:'fire_asbuilt',l:'As-built drawings available?',t:'toggle',showIf:'pv_current=Fire alarm'},
    {k:'fire_prevreport',l:'Last inspection report available?',t:'toggle',showIf:'pv_current=Fire alarm'},
    {k:'fire_monco',l:'Existing monitoring company',t:'text',showIf:'pv_current=Fire alarm'},
    {k:'fire_contractexp',l:'Monitoring contract expiration',t:'date',showIf:'pv_current=Fire alarm'}
   ]},
   {t:'Device locations',table:{key:'fire_devices',unit:'Device',opt:1,cols:[
    {k:'loc',l:'Location / Area',t:'text',wide:1},
    {k:'type',l:'Device type',t:'sel',chips:1,o:['Panel','Annunciator','Smoke','Heat','Duct','Pull station','Horn / strobe','Other']},
    {k:'note',l:'Notes',t:'text',wide:1}
   ]}},
   {t:'C · Building Survey',f:[
    {k:'fire_occ',l:'Occupancy classification',t:'sel',o:['A-Assembly','B-Business','E-Education','I-Institutional','M-Mercantile','R-Residential','S-Storage','Other']},
    {k:'fire_zones',l:'Number of zones',t:'num'},
    {k:'fire_sprinkler',l:'Sprinkler system present?',t:'toggle'},{k:'fire_sprinkpart',l:'Partial sprinkler coverage only?',t:'toggle'},
    {k:'fire_ahu',l:'# HVAC / air-handling units (duct detectors)',t:'num'},
    {k:'fire_hood',l:'Kitchen hood suppression tie-in?',t:'toggle'},
    {k:'fire_elev',l:'Elevator(s) requiring recall?',t:'toggle'},{k:'fire_nelev',l:'# of Elevators',t:'num',showIf:'fire_elev'},
    {k:'fire_elevloc',l:'Elevator locations',t:'text',showIf:'fire_elev'},
    {k:'fire_emlight',l:'Emergency lighting present?',t:'toggle'},
    {k:'fire_generator',l:'Generator on-site?',t:'toggle'},
    {k:'fire_hazard',l:'Special hazard areas (server, chemical, clean room)',t:'text'}
   ]},
   {t:'D · Detection Devices — Counts',f:[
    {k:'fire_nSmoke',l:'Smoke Detectors — count',t:'num'},
    {k:'fire_smoketype',l:'Smoke type',t:'multi',o:['Ionization','Photoelectric','Beam','VESDA/Aspirating']},
    {k:'fire_nHeat',l:'Heat Detectors — count',t:'num'},
    {k:'fire_heattype',l:'Heat type',t:'multi',o:['Fixed','Rate-of-Rise','Combination']},
    {k:'fire_nDuct',l:'Duct Smoke Detectors — count',t:'num'},
    {k:'fire_nPull',l:'Manual Pull Stations — count',t:'num'},
    {k:'fire_co',l:'CO detectors required?',t:'toggle'}
   ]},
   {t:'E · Notification Devices',f:[
    {k:'fire_nHS',l:'Horn / Strobe combos — count',t:'num'},
    {k:'fire_ada',l:'ADA-compliant wall strobes required?',t:'toggle'},
    {k:'fire_voice',l:'Mass notification / voice evac required?',t:'toggle'},
    {k:'fire_ffphone',l:'Firefighter telephone system required?',t:'toggle'},
    {k:'fire_outdoor',l:'Outdoor sounder / strobe required?',t:'toggle'}
   ]},
   {t:'F · Monitoring & Compliance',f:[
    {k:'fire_mon',l:'Monitoring required?',t:'toggle'},{k:'fire_ul',l:'UL listing required?',t:'toggle'},
    {k:'fire_ahj',l:'Local AHJ / fire marshal: name and contact',t:'text'},
    {k:'fire_permit',l:'Permit required?',t:'toggle'},{k:'fire_permitmuni',l:'Permit municipality',t:'text',showIf:'fire_permit'}
   ]},
   {t:'G · Infrastructure & Installation',f:[
    {k:'fire_ceiling',l:'Ceiling type',t:'sel',o:['Drop/T-bar','Drywall','Concrete','Open/Exposed','Other']},
    {k:'fire_wirepath',l:'Wire path accessibility',t:'multi',o:['Open ceiling','Finished walls','Conduit available','Mixed']},
    {k:'fire_cellsignal',l:'Cell signal at the panel',t:'sel',o:['Strong','Moderate','Weak','None'],hint:'weak signal needs an external antenna'},
    {k:'fire_attic',l:'Attic or crawl space access?',t:'toggle'},
    {k:'fire_acpower',l:'Primary AC power at panel location?',t:'toggle'},
    {k:'fire_ceilht',l:'Ceiling height avg (ft)',t:'num'},{k:'fire_ceilmax',l:'Tallest ceiling (ft)',t:'num'}
   ]},
   {t:'Floor Plan & Pins',plan:true},
   {t:'H · Proposal Notes & Next Steps',f:propNotes('fire',['Edwards EST','Fire-Lite by Honeywell','Other'])}
  ]},
 cctv:{name:'CCTV',icon:'cctv',plats:['Eagle Eye Cloud','Alarm.com Cloud','Hanwha NVR On-Prem','Hybrid'],
  count:{type:'table',key:'cctv_cameras',unit:'cameras'},
  sections:[
   {t:'Current System',cur:1,f:[
    {k:'pv_current',l:'There is a camera system now',t:'cur',x:'CCTV / cameras'},
    {k:'cctv_curplat',l:'Current platform / brand',t:'text',showIf:'pv_current=CCTV / cameras'},
    {k:'cctv_existing',l:'Existing recorder / camera model numbers',t:'text',hint:'get two model numbers',showIf:'pv_current=CCTV / cameras'}
   ]},
   {t:'B2 · Platform Fit Questions',pfq:true},
   {t:'Floor Plan & Pins',plan:true},
   {t:'C · Camera Survey by Area',table:{key:'cctv_cameras',cards:true,unit:'Camera',addLabel:'Add camera',cols:[
    {k:'loc',l:'Location / Area',t:'text',wide:1},
    {k:'purpose',l:'What must it show?',t:'text',wide:1},
    {k:'dri',l:'Detail needed',t:'sel',o:['Detect','Recognize','Identify','License plate']},
    {k:'width',l:'Scene width (ft)',t:'num'},{k:'io',l:'In/Out',t:'sel',o:['Indoor','Outdoor']},
    {k:'type',l:'Camera type',t:'sel',chips:1,o:['PTZ','Dome','Bullet','Varifocal','Turret','Fisheye','LPR']},
    {k:'res',l:'Res',t:'sel',o:['4MP','8MP','12MP']},
    {k:'ir',l:'IR?',t:'sel',o:['Yes','No']},{k:'irrange',l:'IR Range (ft)',t:'num'},
    {k:'light',l:'Light problem',t:'sel',o:['None','Glass entrance','Roll-up door','West-facing','Dark at night']},
    {k:'wdr',l:'WDR?',t:'sel',o:['Yes','No']},
    {k:'audio',l:'Audio? (NC: signage req.)',t:'sel',o:['Yes','No']},
    {k:'vandal',l:'Vandal-Resistant?',t:'sel',o:['Yes','No']},
    {k:'mount',l:'Mounting Surface',t:'sel',o:['Wall','Ceiling','Pole','Parapet','Junction box','Pendant']},
    {k:'material',l:'Wall / Ceiling Material',t:'sel',o:['Drywall','Concrete / CMU','Drop ceiling','Metal','Other']},
    {k:'ceilht',l:'Mount Height (ft)',t:'num'},
    {k:'lens',l:'Lens',t:'sel',drop:1,o:['Varifocal','Fixed']},
    {k:'run',l:'Cable Run (ft)',t:'num'},
    {k:'conduit',l:'Existing Conduit?',t:'sel',o:['Yes','No']},
    {k:'special',l:'Special Needs',t:'text',wide:1}
   ]}},
   {t:'D · Network & Storage',f:[
    {k:'cctv_isp',l:'Internet provider',t:'text'},
    {k:'cctv_vlan',l:'Dedicated VLAN for cameras available?',t:'toggle'},
    {k:'cctv_retwho',l:'Who set the retention number?',t:'text',hint:'carrier, brand standard, regulator; get a copy'},
    {k:'cctv_nvrloc',l:'NVR or bridge location',t:'text',hint:'secure, cool, powered'},
    {k:'cctv_switch',l:'PoE switch location, free ports, power budget',t:'text'},
    {k:'cctv_users',l:'Concurrent / mobile users',t:'num'}
   ]},
   {t:'E · Integrations & Analytics',f:[
    {k:'cctv_acint',l:'Access control integration?',t:'toggle',notWith:'access'},
    {k:'cctv_intint',l:'Intrusion (alarm-triggered recording)?',t:'toggle'},
    {k:'cctv_analytics',l:'Video analytics needed',t:'multi',o:['Motion detection','Line crossing','Loitering','Crowd detection','Facial recognition','LPR']},
    {k:'cctv_private',l:'Areas where a camera is a privacy problem',t:'text'},
    {k:'cctv_specialenv',l:'Explosion-proof or special environment',t:'text'},
    {k:'cctv_wontwork',l:'Request that will not work, and what will',t:'area',hint:'say so during the walk'}
   ]},
   {t:'F · Proposal Notes & Next Steps',f:propNotes('cctv',['Eagle Eye Cloud','Alarm.com Cloud','Hanwha NVR On-Prem','Hybrid'])}
  ]},
 access:{name:'Access Control',icon:'access',plats:['Brivo (Cloud)','Alarm.com (Cloud)','LenelS2','Galaxy (On-Prem)','Genetec','Other'],
  count:{type:'table',key:'access_doors',unit:'doors'},
  sections:[
   {t:'Current System',cur:1,f:[
    {k:'pv_current',l:'There is an access control system now',t:'cur',x:'Access control'},
    {k:'access_curplat',l:'Current platform / brand',t:'text',showIf:'pv_current=Access control'},
    {k:'access_cardfmt',l:'Existing card format',t:'text',hint:'26-bit, 37-bit; get a card in hand',showIf:'pv_current=Access control'},
    {k:'access_keyowner',l:'Who owns the card format or key?',t:'text',showIf:'pv_current=Access control'}
   ]},
   {t:'B · Platform Decision',pd:[
    {name:'Brivo (Cloud)',crit:['Internet stable on-site (~500 Kbps/door)','Managing multiple locations, one portal','Open to monthly SaaS subscription','No desire to manage on-site server','Mobile app / remote management required']},
    {name:'Alarm.com (Cloud)',crit:['Already using Alarm.com (intrusion/CCTV)','Wants unified app — alarm+access+cameras','Smaller door count (1–50 doors)','Z-Wave smart lock integration needed','Monthly recurring revenue preferred']},
    {name:'LenelS2',crit:['Server / IT infrastructure on-site','IT staff to maintain system','Data privacy / no-cloud policy','Prefers one-time purchase vs monthly','Single site with sensitive data']},
    {name:'Galaxy (On-Prem / Hybrid)',crit:['Large enterprise / campus environment','High door count, scalable architecture','Existing Galaxy infrastructure to expand','Intrusion + access on one platform','Biometric / multi-tech readers needed']},
    {name:'Genetec',crit:['Security operations center on-site','Video, access and plates in one interface','Many independent sites to join','Existing Genetec or Mercury hardware']}
   ]},
   {t:'Floor Plan & Pins',plan:true},
   {t:'C · Door-by-Door Survey',table:{key:'access_doors',cards:true,unit:'Door',addLabel:'Add door',cols:[
    {k:'loc',l:'Location / Description',t:'text',wide:1},
    {k:'frame',l:'Frame',t:'sel',o:['Wood','Hollow Metal','Aluminum']},
    {k:'dtype',l:'Door Type',t:'sel',o:['Single','Double','Slide']},
    {k:'lock',l:'Current Lock',t:'text'},
    {k:'hw',l:'Hardware',t:'sel',o:['Electric Strike','Mag Lock','Electric Latch']},
    {k:'fail',l:'Fail-Safe / Secure',t:'sel',o:['Fail-safe','Fail-secure']},
    {k:'egress',l:'Egress Door on Fire Plan?',t:'sel',o:['Yes','No']},
    {k:'power',l:'Power at Frame?',t:'sel',o:['Yes','No']},
    {k:'path',l:'Cable Path',t:'sel',o:['Open','Hard']},
    {k:'dist',l:'Distance to Panel (ft)',t:'num'},
    {k:'ada',l:'ADA Operator?',t:'sel',o:['Yes','No']},
    {k:'inout',l:'Readers',t:'sel',o:['In only','In and out']},
    {k:'rex',l:'REX Device?',t:'sel',o:['Yes','No']},
    {k:'dps',l:'Door Position Switch?',t:'sel',o:['Yes','No']},
    {k:'outdoor',l:'Outdoor Reader?',t:'sel',o:['Yes','No']},
    {k:'vandal',l:'Vandal-Resistant Reader?',t:'sel',o:['Yes','No']},
    {k:'rdr',l:'Reader Type',t:'sel',o:['Keypad only','Card only','Card + PIN','Mobile (phone)','Biometric','Multi-tech']},
    {k:'notes',l:'Notes',t:'area',wide:1}
   ]}},
   {t:'D · Credentials & Users',f:[
    {k:'access_users',l:'Total credential holders (users)',t:'num'},
    {k:'access_credformat',l:'Credential format',t:'multi',o:['Key fob','Prox card','Smart card','Mobile app','Biometric fingerprint','Biometric facial']},
    {k:'access_levels',l:'# access levels / groups',t:'num'},
    {k:'access_schedules',l:'Time schedules (after-hours, weekends)',t:'text'},
    {k:'access_visitor',l:'Visitor management required?',t:'toggle'},
    {k:'access_lockdown',l:'Global lockdown required?',t:'toggle'},
    {k:'access_lockdown_act',l:'How is lockdown activated?',t:'multi',o:['Push button','Reader (credential)','Code (keypad)','Other'],showIf:'access_lockdown'},
    {k:'access_lockdown_loc',l:'Lockdown activation location(s)',t:'text',hint:'button, reader or keypad location',showIf:'access_lockdown'}
   ]},
   {t:'E · Special Requirements & Integrations',f:[
    {k:'access_elevator',l:'Elevator control needed?',t:'toggle'},{k:'access_floors',l:'# floors to control',t:'num',showIf:'access_elevator'},
    {k:'access_elevco',l:'Elevator company and # of cars',t:'text',showIf:'access_elevator'},
    {k:'access_gate',l:'Parking / gate access needed?',t:'toggle'},
    {k:'access_gateinfo',l:'Gate type, photo eyes, loops, surge',t:'text',showIf:'access_gate'},
    {k:'access_intercom',l:'Intercom at entry?',t:'toggle'},
    {k:'access_turnstile',l:'Turnstile or mantrap needed?',t:'toggle'},
    {k:'access_cctvint',l:'Integration with CCTV?',t:'toggle'},
    {k:'access_fireint',l:'Fire alarm integration (fail-safe/secure)?',t:'toggle'},
    {k:'access_intint',l:'Intrusion disarm on credential?',t:'toggle'},
    {k:'access_audit',l:'Audit trail / reporting requirements',t:'text'}
   ]},
   {t:'F · Infrastructure & Power',f:[
    {k:'access_panelloc',l:'Controller / panel location',t:'text'},
    {k:'access_poe',l:'PoE network drops at doors?',t:'toggle'},
    {k:'access_ports',l:'Free switch ports and PoE budget',t:'text'},
    {k:'access_firepanel',l:'Fire panel location and who services it',t:'text',hint:'required for any mag lock'},
    {k:'access_ups',l:'Battery backup / UPS required?',t:'toggle'}
   ]},
   {t:'G · Proposal Notes & Next Steps',f:propNotes('access',['Brivo (Cloud)','Alarm.com (Cloud)','LenelS2','Galaxy (On-Prem)','Genetec','Other'])}
  ]},
 burglar:{name:'Burglar / Intrusion',icon:'burglar',plats:['Alarm.com','Other'],
  count:{type:'sum',keys:['burg_zones','burg_motions','burg_contacts','burg_keypads'],unit:'zones/devices'},
  sections:[
   {t:'Current System',cur:1,f:[
    {k:'pv_current',l:'There is an intrusion system now',t:'cur',x:'Burglar / intrusion'},
    {k:'burg_panelmfr',l:'Current platform / panel brand',t:'text',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_model',l:'Model #',t:'text',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_age',l:'Panel age (approx)',t:'text',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_lastsvc',l:'Last service date',t:'date',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_exzones',l:'# existing zones',t:'num',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_zonelist',l:'Zone list obtained?',t:'toggle',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_monco',l:'Existing monitoring company',t:'text',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_contractexp',l:'Monitoring contract expiration',t:'date',showIf:'pv_current=Burglar / intrusion'},
    {k:'burg_monmethod',l:'Current monitoring method',t:'sel',o:['Phone line (POTS)','Cellular','Broadband/IP','Unknown'],showIf:'pv_current=Burglar / intrusion'}
   ]},
   {t:'Device locations',table:{key:'burg_devices',unit:'Device',opt:1,cols:[
    {k:'loc',l:'Location / Area',t:'text',wide:1},
    {k:'type',l:'Device type',t:'sel',chips:1,o:['Panel','Keypad','Motion','Contact','Glass break','Siren','Panic button','Other']},
    {k:'note',l:'Notes',t:'text',wide:1}
   ]}},
   {t:'C · Protection Requirements',f:[
    {k:'burg_extdoors',l:'Total exterior doors',t:'num'},{k:'burg_windows',l:'Total windows',t:'num'},
    {k:'burg_dock',l:'Loading dock / overhead doors',t:'num'},{k:'burg_skylights',l:'Skylights / roof hatches',t:'num'},
    {k:'burg_glassbreak',l:'Glass break detection needed?',t:'toggle'},
    {k:'burg_motion',l:'Interior motion detection needed?',t:'toggle'},
    {k:'burg_motiontype',l:'Motion type',t:'multi',o:['Standard PIR','Dual-tech (PIR+MW)','Pet-immune','Ceiling-mount']},
    {k:'burg_highvalue',l:'High-value protection',t:'multi',o:['Safe / vault','Server / IT closet','Cash drawer / register','Pharmaceutical / controlled','Duress / panic buttons']},
    {k:'burg_env',l:'Environmental sensors',t:'multi',o:['Water / flood','Freeze / temp','CO detector','Power loss alert']}
   ]},
   {t:'D · System Design & Installation',f:[
    {k:'burg_keypadtype',l:'Keypad type',t:'sel',o:['Touchscreen','Standard','Remote app']},
    {k:'burg_wirepath',l:'Wire path accessibility',t:'multi',o:['Open ceiling','Crawl space','Finished walls','Conduit','Mixed']},
    {k:'burg_app',l:'Remote access / app control required?',t:'toggle'},
    {k:'burg_ceiling',l:'Ceiling type',t:'sel',o:['Drop/T-bar','Drywall','Concrete','Open/Exposed']},
    {k:'burg_acpower',l:'AC power at panel location?',t:'toggle'}
   ]},
   {t:'E · Platform & Monitoring',pd:[
    {name:'Alarm.com',crit:['Interactive services — remote arm/disarm','Geo-fencing / auto arm-disarm','Z-Wave device integration (locks/lights)','Crash & smash protection','Already using Alarm.com (access/CCTV)']}
   ],f:[
    {k:'burg_appusers',l:'Alarm.com app user count',t:'num'},
    {k:'burg_rmr',l:'Monthly RMR plan',t:'sel',o:['Basic','Standard','Expanded']},
    {k:'burg_monplan',l:'Monitoring plan',t:'sel',o:['Chekt video verification','Standard central station','Self-monitoring (app)']},
    {k:'burg_chektcams',l:'Cameras for Chekt verification',t:'text',showIf:'burg_monplan=Chekt video verification'},
    {k:'burg_central',l:'Central station and dispatch steps',t:'text'},
    {k:'burg_falsehist',l:'False alarm history at location',t:'area',hint:'pain signal'},
    {k:'burg_insdiscount',l:'Insurance discount for monitored alarm?',t:'toggle'}
   ]},
   {t:'F · Network & Communications',f:[
    {k:'burg_cellsignal',l:'Cellular signal strength at panel',t:'sel',o:['','Strong','Moderate','Weak','None']},
    {k:'burg_broadband',l:'Internet / broadband at panel?',t:'toggle'},
    {k:'burg_cellbackup',l:'Cellular backup communicator required?',t:'toggle'},
    {k:'burg_primarypath',l:'Primary communication path',t:'sel',o:['Broadband / IP','Cellular (primary)','Cellular (backup only)']}
   ]},
   {t:'G · Compliance & Permitting',f:[
    {k:'burg_permit',l:'Alarm permit required?',t:'toggle'},{k:'burg_permitno',l:'Existing permit # on file',t:'text'},
    {k:'burg_falseord',l:'False alarm ordinance in jurisdiction?',t:'toggle'},{k:'burg_fines',l:'False alarm fines',t:'text',showIf:'burg_falseord'},
    {k:'burg_ul',l:'UL listing required by insurance?',t:'toggle'},
    {k:'burg_carrier',l:'Insurance carrier',t:'text'}
   ]},
   {t:'Floor Plan & Pins',plan:true},
   {t:'H · Proposal Notes & Next Steps',f:[
    {k:'burg_zones',l:'New zone count',t:'num'},{k:'burg_motions',l:'Motion detectors',t:'num'},
    {k:'burg_contacts',l:'Door/window contacts',t:'num'},{k:'burg_keypads',l:'Keypads',t:'num'},
    ...propNotes('burglar',['Alarm.com','Other'])
   ]}
  ]}
};

/* =============== PRE-VISIT INTEL =============== */
const PREVISIT=[
 {t:'Account Intel',f:[
  {k:'pv_company',l:'Company / Business Name',t:'text',req:1},
  {k:'pv_parent',l:'Parent Account',t:'text',hint:'multi-location? name the parent'},
  {k:'pv_contact',l:'Contact Name',t:'text'},{k:'pv_title',l:'Title / Role',t:'text'},
  {k:'pv_phone',l:'Phone',t:'tel'},{k:'pv_email',l:'Email',t:'email'},
  {k:'pv_address',l:'Address / Location',t:'text'},
  {k:'pv_city',l:'City',t:'sel',o:['',...LISTS.cities,'Other']},
  {k:'pv_city_other',l:'City — type it in',t:'text',showIf:'pv_city=Other'},
  {k:'pv_icp',l:'ICP Category',t:'sel',list:'icpCat'},
  {k:'pv_leadsource',l:'Lead Source',t:'sel',o:['Cold call / prospecting','Referral','Inbound / website','Existing customer — upsell','Job site / drive-by','Trade show / event']}
 ]},
 {t:'Current System Intel',f:[
  {k:'pv_current',l:'Systems they have now',t:'multi',hint:'leave blank for a new install',o:['Fire alarm','CCTV / cameras','Access control','Burglar / intrusion']},
  {k:'pv_curbrand',l:'Current service company',t:'text',showIf:'pv_current'},
  {k:'pv_reason',l:'Why they are looking, and what they need',t:'area',hint:'pain signal'},
  {k:'pv_cost',l:'What the current problem costs them each year',t:'text',hint:'truck rolls, losses, fines, staff time'},
  {k:'pv_deadline',l:'Deadline that forces a decision',t:'text',hint:'inspection, renewal, opening date'},
  {k:'pv_urgency',l:'Urgency signals heard on call',t:'multi',o:['Failed inspection','Insurance requirement','Break-in / incident','System not working','New location / expanding','Renewing / switching vendors']}
 ]},
 {t:'Decision-Maker & Deal Intel',f:[
  {k:'pv_dm',l:'Role of the decision maker',t:'sel',o:['','Owner / operator','Facilities manager','Regional manager','Property manager','Other']},
  {k:'pv_dmname',l:'Who signs the purchase order?',t:'text',hint:'name and title'},
  {k:'pv_criteria',l:'What must the winning bid prove?',t:'area',hint:'pass inspection, one platform, response time'},
  {k:'pv_decproc',l:'How they approve it',t:'multi',o:['Owner approves','Facilities approves','Board or committee review','Public procurement']},
  {k:'pv_paper',l:'Contract and purchasing path',t:'text',hint:'our paper or theirs? how many weeks?'},
  {k:'pv_champion',l:'Champion',t:'text',hint:'who inside will push for this project?'},
  {k:'pv_champchecks',l:'Champion checks',t:'multi',o:['Can reach the signer','Has a personal stake','Has done something for us']},
  {k:'pv_dmsite',l:'Decision maker at the walk?',t:'toggle'},
  {k:'pv_budget',l:'Budget range',t:'text',hint:'e.g. $8K–$15K'},{k:'pv_timeline',l:'Timeline to buy and install',t:'text'},
  {k:'pv_competing',l:'Competing bids expected from',t:'text',hint:'type None if there are none'},
  {k:'pv_next',l:'Next step / follow-up date',t:'text'}
 ]}
];

/* =============== REMOVED QUESTIONS ===============
   Walks on phones still hold these answers. to: the answer moves to that question.
   add: a tick moves to that choice of a list. The others stay in the walk, and the internal copy shows them. */
const RETIRED={
 pv_signer:{to:'pv_dmname'},pv_notes:{to:'pv_reason'},cctv_itmgr:{to:'site_it'},access_itmgr:{to:'site_it'},burg_itcontact:{to:'site_it'},fire_ahjcontact:{to:'fire_ahj'},
 fire_exist:{add:['pv_current','Fire alarm']},burg_exist:{add:['pv_current','Burglar / intrusion']},fire_nfpa:{add:['site_compliance','NFPA 72']},fire_insdriving:{add:['pv_urgency','Insurance requirement']},
 pv_sysage:{l:'System age (approx)'},pv_scope:{l:'Systems to scope'},cctv_lines:{l:'Hanwha camera lines'},cctv_q_ret:{l:'Days of footage'},cctv_compretention:{l:'Compliance retention (days)'},
 cctv_hipaa:{l:'HIPAA / compliance requirements for footage'},cctv_cablereuse:{l:'Existing cable usable'},access_power:{l:'Power available at each door'},access_wiring:{l:'Wiring accessibility'},
 fire_devloc:{l:'Device locations by zone'},fire_annun:{l:'Annunciator panel location'},fire_remannun:{l:'Remote annunciator locations'},fire_panelloc:{l:'Fire alarm: proposed panel location'},burg_panelloc:{l:'Intrusion: proposed panel location'},burg_keypadloc:{l:'Keypad locations'},burg_sirens:{l:'Siren and strobe locations'},burg_glassloc:{l:'Glass break locations'},burg_motionloc:{l:'Motion detector areas'},burg_panicloc:{l:'Panic button locations'},
 burg_muni:{l:'Municipality / jurisdiction'},burg_chekt:{l:'Chekt video verification'}
};
Object.keys(SCHEMA).forEach(p=>['budget','timeline','competing','next'].forEach(x=>{RETIRED[p+'_'+x]={to:'pv_'+x,from:SCHEMA[p].name};}));
Object.keys(SCHEMA).forEach(p=>{RETIRED[p+'_dmpresent']={to:'pv_dmsite'};});
