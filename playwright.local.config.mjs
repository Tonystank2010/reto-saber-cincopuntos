import base from '/home/user/reto-saber-cincopuntos/playwright.config.js'
export default {...base,use:{...base.use,launchOptions:{executablePath:'/opt/pw-browsers/chromium',args:['--no-sandbox','--host-resolver-rules=MAP *.supabase.co ~NOTFOUND']}}}
