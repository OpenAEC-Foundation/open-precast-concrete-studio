import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const compositions = path.join(root, 'compositions');
mkdirSync(compositions, { recursive: true });

const common = `
  #root{position:absolute;inset:0;overflow:hidden;background:#fff;color:#36363E;font-family:Inter,Arial,sans-serif}
  #root *{box-sizing:border-box}
  .rule{position:absolute;left:96px;right:96px;top:93px;height:2px;background:#d8d8d6}
  .kicker{position:absolute;left:98px;top:47px;font:600 28px/1.2 Inter,Arial,sans-serif;letter-spacing:.04em;color:#686870}
  .title{position:absolute;left:98px;top:170px;width:620px;font:700 72px/1.06 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em}
  .title em{font-style:normal;color:#D97706}
  .body{position:absolute;left:100px;top:385px;width:540px;font:400 32px/1.35 Inter,Arial,sans-serif}
  .photo{position:absolute;overflow:hidden;border:2px solid #d5d5d3;border-radius:4px;background:white}
  .photo img{position:absolute;max-width:none}
  .fact{position:absolute;left:100px;bottom:110px;font:600 29px/1.25 Inter,Arial,sans-serif;color:#36363E}
  .fact strong{color:#D97706}
  .bar{position:absolute;left:0;right:0;bottom:0;height:18px;background:#D97706}
  .number{position:absolute;right:98px;top:47px;font:600 28px/1.2 Inter,Arial,sans-serif;color:#686870}
`;

const scenes = [
  {id:'scene1',duration:5,markup:`
    <div class="rule"></div><div class="kicker">OPENAEC · OPEN PRECAST CONCRETE STUDIO</div>
    <div class="number">BP-ROOSTER-01</div>
    <h1 id="s1-title" class="title clip" data-start="0.2" data-duration="4.8">Van plaat<br>naar <em>BIM</em></h1>
    <p id="s1-body" class="body clip" data-start="1.1" data-duration="3.9">Eén balkonplaat.<br>Elk detail in beeld.</p>
    <div class="photo" style="left:760px;top:165px;width:1065px;height:770px" data-layout-allow-overflow>
      <img id="s1-model" class="clip" data-start="0" data-duration="5" src="assets/ui/05-3d-canvas.png" style="width:1810px;left:-373px;top:-190px" alt="Echt 3D-model van de balkonplaat">
    </div><div class="bar"></div>`,tween:`
    tl.fromTo('#s1-title',{opacity:0,y:22},{opacity:1,y:0,duration:.38,ease:'power3.out'},.2);
    tl.fromTo('#s1-body',{opacity:0,y:12},{opacity:1,y:0,duration:.3,ease:'power2.out'},1.1);
    tl.fromTo('#s1-model',{scale:1.02,x:0},{scale:1.1,x:-36,duration:4.8,ease:'power1.inOut'},0);`},
  {id:'scene2',duration:6,markup:`
    <div class="rule"></div><div class="kicker">01 · VORM EN MAAT</div><div class="number">3.200 × 1.600 mm</div>
    <h2 id="s2-title" class="title clip" data-start="0.2" data-duration="5.8">Sparing verandert<br>het <em>volume</em></h2>
    <p id="s2-body" class="body clip" data-start=".6" data-duration="5.4">Dezelfde plaat, nu met een doorgang en oplegrand.</p>
    <div class="photo" style="left:755px;top:155px;width:1070px;height:770px" data-layout-allow-overflow data-layout-allow-overlap>
      <img id="s2-before" class="clip" data-start="0" data-duration="3.1" src="assets/ui/01-basis-canvas.png" style="width:1770px;left:-350px;top:-185px" alt="Balkonplaat voor de sparing">
      <img id="s2-after" class="clip" data-start="2.9" data-duration="3.1" src="assets/ui/02-sparing-invoer-canvas.png" style="width:1770px;left:-350px;top:-185px" alt="Dezelfde balkonplaat met sparing">
    </div>
    <div id="s2-fact" class="fact clip" data-start="3.2" data-duration="2.8">0,922 → <strong>0,899 m³</strong> beton</div><div class="bar"></div>`,tween:`
    tl.fromTo('#s2-title',{opacity:0,y:20},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#s2-after',{opacity:0},{opacity:1,duration:.23,ease:'none'},2.9);
    tl.fromTo('#s2-fact',{opacity:0,y:14},{opacity:1,y:0,duration:.3,ease:'power2.out'},3.2);`},
  {id:'scene3',duration:6,markup:`
    <div class="rule"></div><div class="kicker">02 · SPARING EN ROOSTER</div><div class="number">BP-ROOSTER-01</div>
    <h2 id="s3-title" class="clip" data-start="0.2" data-duration="5.8" style="position:absolute;left:98px;top:130px;font:700 63px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">Een <span style="color:#D97706">beloopbaar rooster</span></h2>
    <div class="photo" style="left:98px;top:255px;width:505px;height:690px" data-layout-allow-overflow>
      <img id="s3-fields" class="clip" data-start="0" data-duration="6" src="assets/ui/02-sparing-velden.png" style="width:505px;left:0;top:-35px" alt="Sparingvelden uit de app">
    </div>
    <div class="photo" style="left:645px;top:255px;width:1180px;height:690px" data-layout-allow-overflow>
      <img id="s3-plan" class="clip" data-start="0" data-duration="6" src="assets/ui/03-bovenaanzicht-canvas.png" style="width:1450px;left:-135px;top:-80px" alt="Bovenaanzicht van dezelfde sparing">
    </div><div id="s3-fact" class="fact clip" data-start="1.2" data-duration="4.8" style="left:670px;bottom:120px;background:white;padding:12px 20px;border-left:7px solid #D97706">Oplegrand <strong>40 × 20 mm</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#s3-title',{opacity:0,y:16},{opacity:1,y:0,duration:.32,ease:'power3.out'},.2);
    tl.fromTo('#s3-plan',{scale:1.01},{scale:1.07,duration:5.7,ease:'power1.inOut'},0);
    tl.fromTo('#s3-fact',{opacity:0,x:-18},{opacity:1,x:0,duration:.3,ease:'power2.out'},1.2);`},
  {id:'scene4',duration:6,markup:`
    <div class="rule"></div><div class="kicker">03 · DOORSNEDE A–A</div><div class="number">SNEDE X = 1.600 mm</div>
    <h2 id="s4-title" class="clip" data-start="0.2" data-duration="5.8" style="position:absolute;left:98px;top:142px;font:700 65px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">De <span style="color:#D97706">doorsnede</span> telt mee</h2>
    <div class="photo" style="left:96px;top:255px;width:1728px;height:560px" data-layout-allow-overflow>
      <img id="s4-section" class="clip" data-start="0" data-duration="6" src="assets/ui/04-doorsnede-canvas.png" style="width:1780px;left:-26px;top:-205px" alt="Echte doorsnede met roostersponning">
    </div>
    <div id="s4-fact" class="fact clip" data-start=".9" data-duration="5.1" style="bottom:100px">Sparing <strong>21,600 L</strong> · sponning <strong>1,248 L</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#s4-title',{opacity:0,y:20},{opacity:1,y:0,duration:.36,ease:'power3.out'},.2);
    tl.fromTo('#s4-section',{scale:1.01},{scale:1.06,duration:5.8,ease:'power1.inOut'},0);`},
  {id:'scene5',duration:6,markup:`
    <div class="rule"></div><div class="kicker">04 · RUST 3D</div><div class="number">SNIJBOX · INBOUWDELEN</div>
    <h2 id="s5-title" class="title clip" data-start="0.2" data-duration="5.8">Kijk <em>binnen</em><br>de plaat</h2>
    <p id="s5-body" class="body clip" data-start=".7" data-duration="5.3">Snij het model open. Bekijk rooster, wapening en verbindingen.</p>
    <div class="photo" style="left:755px;top:155px;width:1070px;height:770px" data-layout-allow-overflow data-layout-allow-overlap>
      <img id="s5-solid" class="clip" data-start="0" data-duration="2.1" src="assets/ui/05-3d-canvas.png" style="width:1770px;left:-350px;top:-185px" alt="Gesloten plaat in 3D">
      <img id="s5-cut" class="clip" data-start="1.95" data-duration="2.2" src="assets/ui/06-snijbox-canvas.png" style="width:1770px;left:-350px;top:-185px" alt="Plaat met snijbox">
      <img id="s5-parts" class="clip" data-start="4" data-duration="2" src="assets/ui/07-inbouwdelen-canvas.png" style="width:1770px;left:-350px;top:-185px" alt="Afzonderlijke inbouwdelen in 3D">
    </div><div class="bar"></div>`,tween:`
    tl.fromTo('#s5-title',{opacity:0,y:18},{opacity:1,y:0,duration:.34,ease:'power3.out'},.2);
    tl.fromTo('#s5-cut',{opacity:0},{opacity:1,duration:.25,ease:'none'},1.95);
    tl.fromTo('#s5-parts',{opacity:0},{opacity:1,duration:.25,ease:'none'},4);`},
  {id:'drain1',duration:6,markup:`
    <div class="rule"></div><div class="kicker">05 · GALERIJPLAAT GP-A01</div><div class="number">ECHT MODEL · 3.600 × 1.800 mm</div>
    <h2 id="d1-title" class="title clip" data-start=".2" data-duration="5.8">Afschot naar<br>de <em>goot</em></h2>
    <p id="d1-body" class="body clip" data-start=".8" data-duration="5.2">Een vlak met 1,5% afschot voert water naar de vrije rand.</p>
    <div class="photo" style="left:760px;top:155px;width:1065px;height:770px" data-layout-allow-overflow>
      <img id="d1-model" class="clip" data-start="0" data-duration="6" src="assets/ui/10-galerij-3d-canvas.png" style="width:1660px;left:-290px;top:-135px" alt="Werkelijk 3D-model van galerijplaat met langsgoot">
    </div><div id="d1-fact" class="fact clip" data-start="1.7" data-duration="4.3">Verval over 1.800 mm: <strong>27 mm</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#d1-title',{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#d1-model',{scale:1.02},{scale:1.09,duration:5.7,ease:'power1.inOut'},0);`},
  {id:'drain2',duration:7,markup:`
    <div class="rule"></div><div class="kicker">06 · BOVENAANZICHT</div><div class="number">GP-A01 · HWA-RESERVERING</div>
    <h2 id="d2-title" class="clip" data-start=".2" data-duration="6.8" style="position:absolute;left:98px;top:125px;font:700 65px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">Goot én <span style="color:#D97706">afvoerpunt</span></h2>
    <div class="photo" style="left:98px;top:250px;width:1726px;height:690px" data-layout-allow-overflow>
      <img id="d2-plan" class="clip" data-start="0" data-duration="7" src="assets/ui/11-galerij-plan-canvas.png" style="width:1500px;left:110px;top:-95px" alt="Werkelijk bovenaanzicht met langsgoot en HWA-punt">
    </div><div id="d2-fact" class="fact clip" data-start="1.2" data-duration="5.8" style="left:1230px;bottom:125px;background:#fff;padding:12px 18px;border-left:7px solid #D97706">HWA <strong>X 720 · Y 1.680 mm</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#d2-title',{opacity:0,y:16},{opacity:1,y:0,duration:.32,ease:'power3.out'},.2);
    tl.fromTo('#d2-plan',{scale:1.01,x:0},{scale:1.05,x:-28,duration:6.7,ease:'power1.inOut'},0);
    tl.fromTo('#d2-fact',{opacity:0,x:18},{opacity:1,x:0,duration:.3,ease:'power2.out'},1.2);`},
  {id:'drain3',duration:6,markup:`
    <div class="rule"></div><div class="kicker">07 · DOORSNEDE LANGSGOOT</div><div class="number">GP-A01</div>
    <h2 id="d3-title" class="title clip" data-start=".2" data-duration="5.8">Goot in het<br><em>beton</em></h2>
    <p id="d3-body" class="body clip" data-start=".7" data-duration="5.3">De rechthoekige uitsparing loopt langs de vrije rand.</p>
    <div class="photo" style="left:760px;top:155px;width:1065px;height:770px" data-layout-allow-overflow>
      <img id="d3-detail" class="clip" data-start="0" data-duration="6" src="assets/ui/12-langsgoot-detail-canvas.png" style="width:1160px;left:-47px;top:18px" alt="In de app ingezoomde vector-doorsnede van de goot">
    </div><div id="d3-fact" class="fact clip" data-start="1.3" data-duration="4.7">Breedte <strong>120 mm</strong> · diepte <strong>20 mm</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#d3-title',{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#d3-detail',{scale:1.01},{scale:1.06,duration:5.7,ease:'power1.inOut'},0);`},
  {id:'drain4',duration:6,markup:`
    <div class="rule"></div><div class="kicker">08 · WATERHOL ONDERZIJDE</div><div class="number">GP-A01</div>
    <h2 id="d4-title" class="title clip" data-start=".2" data-duration="5.8"><em>Druipgroef</em><br>apart getekend</h2>
    <p id="d4-body" class="body clip" data-start=".7" data-duration="5.3">Een V-waterhol onder de vrije rand houdt afwatering en onderzijde gescheiden.</p>
    <div class="photo" style="left:760px;top:155px;width:1065px;height:770px" data-layout-allow-overflow>
      <img id="d4-detail" class="clip" data-start="0" data-duration="6" src="assets/ui/12-waterhol-detail-canvas.png" style="width:1160px;left:-47px;top:18px" alt="In de app ingezoomde vector-doorsnede van het waterhol">
    </div><div id="d4-fact" class="fact clip" data-start="1.2" data-duration="4.8">Goot + waterhol: <strong>8,870 L</strong> uitsparing</div><div class="bar"></div>`,tween:`
    tl.fromTo('#d4-title',{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#d4-detail',{scale:1.01},{scale:1.06,duration:5.7,ease:'power1.inOut'},0);`},
  {id:'drain5',duration:7,markup:`
    <div class="rule"></div><div class="kicker">09 · AFWATERING CONTROLEREN</div><div class="number">GP-V-GOOT-01</div>
    <h2 id="d5-title" class="clip" data-start=".2" data-duration="6.8" style="position:absolute;left:98px;top:125px;font:700 63px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">V-goot: <span style="color:#D97706">controleer de buitenlip</span></h2>
    <div class="photo" style="left:98px;top:255px;width:1050px;height:650px" data-layout-allow-overflow>
      <img id="d5-section" class="clip" data-start="0" data-duration="7" src="assets/ui/13-vgoot-waarschuwing-canvas.png" style="width:1120px;left:-35px;top:-45px" alt="Echte V-gootdoorsnede uit de app">
    </div>
    <div class="photo" style="left:1190px;top:255px;width:630px;height:650px" data-layout-allow-overflow>
      <img id="d5-fields" class="clip" data-start="0" data-duration="7" src="assets/ui/13-vgoot-velden-2x.png" style="width:300px;left:165px;top:10px" alt="Werkelijke invoervelden van V-goot en HWA">
      <img id="d5-warning" class="clip" data-start="1.3" data-duration="5.7" src="assets/ui/13-vgoot-waarschuwing-2x.png" style="width:570px;left:30px;top:410px" alt="Werkelijke waarschuwing: buitenlip ligt 1 mm lager dan HWA">
    </div><div id="d5-fact" class="fact clip" data-start="1.4" data-duration="5.6" style="bottom:85px">De app waarschuwt bij <strong>1 mm</strong> hoogteverschil.</div><div class="bar"></div>`,tween:`
    tl.fromTo('#d5-title',{opacity:0,y:16},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#d5-warning',{opacity:0},{opacity:1,duration:.35,ease:'power2.out'},1.3);
    tl.fromTo('#d5-fields',{scale:1.01},{scale:1.035,duration:6.7,ease:'power1.inOut'},0);
    tl.fromTo('#d5-section',{scale:1.01},{scale:1.06,duration:6.7,ease:'power1.inOut'},0);`},
  {id:'detail1',duration:7,markup:`
    <div class="rule"></div><div class="kicker">10 · AANSLUITING KOZIJN</div><div class="number">BP-VEBO-D01 · PRINCIPE</div>
    <h2 id="k1-title" class="clip" data-start=".2" data-duration="6.8" style="position:absolute;left:98px;top:125px;font:700 63px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">Keep voor het <span style="color:#D97706">kozijn</span></h2>
    <div class="photo" style="left:98px;top:255px;width:1190px;height:650px" data-layout-allow-overflow>
      <img id="k1-section" class="clip" data-start="0" data-duration="7" src="assets/ui/14-kozijn-detail-canvas.png" style="width:1220px;left:-15px;top:-5px" alt="Werkelijke ingezoomde doorsnede met kozijnsponning en ondersprong">
    </div>
    <div class="photo" style="left:1315px;top:255px;width:505px;height:650px" data-layout-allow-overflow>
      <img id="k1-fields" class="clip" data-start="0" data-duration="7" src="assets/ui/15-kozijn-velden-2x.png" style="width:390px;left:57px;top:10px" alt="Echte appinstellingen voor sponning en ondersprong">
    </div><div id="k1-fact" class="fact clip" data-start="1.2" data-duration="5.8" style="bottom:85px">Sponning <strong>40 × 20</strong> · ondersprong <strong>60 × 25 mm</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#k1-title',{opacity:0,y:16},{opacity:1,y:0,duration:.33,ease:'power3.out'},.2);
    tl.fromTo('#k1-section',{scale:1.01,x:0},{scale:1.05,x:-25,duration:6.7,ease:'power1.inOut'},0);`},
  {id:'drain6',duration:6,markup:`
    <div class="rule"></div><div class="kicker">11 · ALTERNATIEF RANDETAIL</div><div class="number">BP-RINGGOOT-01</div>
    <h2 id="d6-title" class="title clip" data-start=".2" data-duration="5.8">Rondom het<br>loopvlak: <em>ringgoot</em></h2>
    <p id="d6-body" class="body clip" data-start=".7" data-duration="5.3">Vier zijden vormen één doorlopend gootprofiel.</p>
    <div class="photo" style="left:755px;top:155px;width:1070px;height:770px" data-layout-allow-overflow data-layout-allow-overlap>
      <img id="d6-plan" class="clip" data-start="0" data-duration="2.9" src="assets/ui/16-ringgoot-plan-canvas.png" style="width:1450px;left:-190px;top:-75px" alt="Ringgoot in het echte bovenaanzicht">
      <img id="d6-model" class="clip" data-start="2.75" data-duration="3.25" src="assets/ui/17-ringgoot-3d-canvas.png" style="width:1660px;left:-295px;top:-130px" alt="Ringgoot in de echte 3D-weergave">
    </div><div id="d6-fact" class="fact clip" data-start="3.1" data-duration="2.9">Gootuitsparing <strong>13,200 L</strong></div><div class="bar"></div>`,tween:`
    tl.fromTo('#d6-title',{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#d6-model',{opacity:0},{opacity:1,duration:.28,ease:'none'},2.75);`},
  {id:'scene6',duration:7,markup:`
    <div class="rule"></div><div class="kicker">12 · IFC4-OVERDRACHT</div><div class="number">BIM BASIS ILS · NAA.K.T.</div>
    <h2 id="s6-title" class="title clip" data-start="0.2" data-duration="6.8">Elk element<br>in <em>IFC4</em></h2>
    <p id="s6-body" class="body clip" data-start=".8" data-duration="6.2">Merk, bouwlaag, materiaal en classificatie blijven gekoppeld.</p>
    <div class="photo" style="left:780px;top:146px;width:1000px;height:770px" data-layout-allow-overflow>
      <img id="s6-bim" class="clip" data-start="0" data-duration="7" src="assets/ui/08-bim-velden.png" style="width:855px;left:69px;top:-12px" alt="BIM-paneel met IFC4 en NL-SfB">
    </div>
    <div id="s6-fact" class="fact clip" data-start="1.6" data-duration="5.4">NL-SfB <strong>23.22</strong><br><span style="font-size:29px">beton_gewapend_prefab-element</span></div><div class="bar"></div>`,tween:`
    tl.fromTo('#s6-title',{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:'power3.out'},.2);
    tl.fromTo('#s6-bim',{scale:1.01},{scale:1.07,duration:6.7,ease:'power1.inOut'},0);
    tl.fromTo('#s6-fact',{opacity:0,y:14},{opacity:1,y:0,duration:.3,ease:'power2.out'},1.6);`},
  {id:'scene7',duration:3,markup:`
    <div class="rule"></div><div class="kicker">13 · ELEMENTBLAD</div><div class="number">BP-ROOSTER-01</div>
    <h2 id="s7-title" class="clip" data-start="0.2" data-duration="2.8" style="position:absolute;left:98px;top:130px;font:700 65px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">Eén element. <span style="color:#D97706">Eén tekening.</span></h2>
    <div class="photo" style="left:98px;top:245px;width:1725px;height:680px" data-layout-allow-overflow>
      <img id="s7-sheet" class="clip" data-start="0" data-duration="3" src="assets/ui/09-elementblad.png" style="width:1700px;left:12px;top:12px" alt="Elementblad van de balkonplaat">
    </div><div class="bar"></div>`,tween:`
    tl.fromTo('#s7-title',{opacity:0,y:16},{opacity:1,y:0,duration:.3,ease:'power3.out'},.2);`},
  {id:'scene8',duration:3,markup:`
    <div class="rule"></div><div class="kicker">OPENAEC FOUNDATION</div>
    <img id="s8-logo" class="clip" data-start="0" data-duration="3" src="assets/openaec-symbol.svg" style="position:absolute;left:762px;top:220px;width:390px;height:390px" alt="OpenAEC-symbool">
    <h2 id="s8-title" class="clip" data-start=".3" data-duration="2.7" style="position:absolute;left:360px;top:690px;width:1200px;text-align:center;font:700 78px/1.1 'Space Grotesk',Inter,sans-serif;letter-spacing:-.04em">Open Precast <span style="color:#D97706">Concrete Studio</span></h2>
    <p id="s8-claim" class="clip" data-start=".6" data-duration="2.4" style="position:absolute;left:470px;top:850px;width:980px;text-align:center;font:400 30px Inter,Arial,sans-serif">Teken. Toets. Exporteer.</p><div class="bar"></div>`,tween:`
    tl.fromTo('#s8-logo',{scale:.8,opacity:0},{scale:1,opacity:1,duration:.45,ease:'back.out(1.3)'},0);
    tl.fromTo('#s8-title',{opacity:0,x:-24},{opacity:1,x:0,duration:.4,ease:'power3.out'},.3);`}
];

for (const scene of scenes) {
  writeFileSync(path.join(compositions, scene.id + '.html'), `<!doctype html>
<template>
<style>${common}</style>
<div id="root" data-composition-id="${scene.id}" data-width="1920" data-height="1080">
${scene.markup}
</div>
<script>
  window.__timelines = window.__timelines || {};
  const tl = gsap.timeline({paused:true});
  ${scene.tween}
  window.__timelines['${scene.id}'] = tl;
</script>
</template>
`);
}

let start = 0;
const hosts = scenes.map(scene => {
  const host = `<div id="${scene.id}" class="clip" data-composition-id="${scene.id}" data-composition-src="compositions/${scene.id}.html" data-start="${start}" data-duration="${scene.duration}" data-track-index="0" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`;
  start += scene.duration;
  return host;
}).join('\n');

writeFileSync(path.join(root, 'index.html'), `<!doctype html>
<html lang="nl" data-composition-variables='[{"id":"accent","type":"color","label":"OpenAEC-accent","default":"#D97706"}]'>
<head><meta charset="utf-8"><meta name="viewport" content="width=1920, height=1080">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
@font-face{font-family:Inter;src:url('assets/fonts/Inter-Regular.ttf')}@font-face{font-family:Inter;src:url('assets/fonts/Inter-SemiBold.ttf');font-weight:600}
@font-face{font-family:'Space Grotesk';src:url('assets/fonts/SpaceGrotesk-Medium.ttf');font-weight:500}@font-face{font-family:'Space Grotesk';src:url('assets/fonts/SpaceGrotesk-Bold.ttf');font-weight:700}
*{box-sizing:border-box}html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#fff}
#root{position:relative;width:1920px;height:1080px;background:#fff}
</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="${start}" data-width="1920" data-height="1080">
${hosts}
<audio id="open-aec-music" class="clip" data-start="0" data-duration="${start}" data-track-index="1" data-volume="0.55" data-fade-in="1" data-fade-out="2" src="assets/music87.m4a"></audio>
</div><script>window.__timelines=window.__timelines||{};window.__timelines.main=gsap.timeline({paused:true});</script></body></html>`);

console.log(`Built ${scenes.length} scenes, ${start} seconds`);
