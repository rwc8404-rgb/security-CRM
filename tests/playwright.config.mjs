import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'.',timeout:30000,workers:3,reporter:'line',
 use:{actionTimeout:6000,baseURL:'http://localhost:4173',serviceWorkers:'block',timezoneId:'America/New_York',locale:'en-US',screenshot:'only-on-failure'},
 projects:[
  {name:'phone',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}},
  {name:'desktop',use:{viewport:{width:1280,height:800}}}
 ],
 webServer:{command:'node server.mjs',url:'http://localhost:4173/Field_Console_Drive.html',reuseExistingServer:true}
});
