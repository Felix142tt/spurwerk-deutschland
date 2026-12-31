// Spurwerk – Kartendaten und Spielwerte. Koordinaten sind [Länge, Breite], von Hand vereinfacht.
const BORDER = [
[8.65,54.91],[9.0,54.87],[9.42,54.83],[9.95,54.78],[10.03,54.55],[9.95,54.47],[10.18,54.45],[10.2,54.33],[10.35,54.43],[10.7,54.32],[11.1,54.38],
[11.08,54.2],[10.8,54.08],[10.87,53.96],[11.2,54.0],[11.45,53.9],[11.65,54.12],[12.1,54.18],[12.35,54.3],[12.52,54.47],[12.95,54.43],[13.1,54.3],
[13.4,54.15],[13.75,54.15],[14.22,53.92],[14.27,53.7],[14.3,53.55],[14.42,53.27],[14.37,53.05],[14.15,52.95],[14.35,52.8],[14.64,52.57],[14.55,52.35],
[14.7,52.1],[14.6,51.8],[14.73,51.55],[15.0,51.35],[15.03,51.1],[14.82,50.87],[14.6,50.92],[14.3,51.05],[14.25,50.88],[13.9,50.79],[13.5,50.68],
[13.2,50.5],[12.95,50.41],[12.5,50.38],[12.3,50.2],[12.1,50.32],[12.2,50.1],[12.5,49.95],[12.45,49.7],[12.65,49.43],[13.0,49.28],[13.4,48.98],
[13.83,48.77],[13.75,48.55],[13.45,48.55],[13.3,48.3],[13.0,48.25],[12.76,48.1],[13.0,47.85],[13.08,47.65],[13.02,47.47],[12.75,47.67],[12.2,47.6],
[11.6,47.58],[11.4,47.45],[11.1,47.4],[10.87,47.53],[10.45,47.55],[10.2,47.28],[10.1,47.4],[9.97,47.53],[9.73,47.55],[9.2,47.66],[8.85,47.7],
[8.6,47.8],[8.4,47.58],[7.9,47.57],[7.59,47.58],[7.55,47.9],[7.6,48.15],[7.8,48.55],[8.1,48.85],[8.22,48.97],[7.7,49.05],[7.4,49.17],[7.03,49.13],
[6.73,49.17],[6.37,49.47],[6.5,49.8],[6.13,50.05],[6.2,50.25],[6.3,50.5],[6.03,50.75],[6.05,50.95],[5.9,51.03],[6.15,51.17],[6.2,51.4],[5.98,51.8],
[6.4,51.85],[6.8,51.97],[7.05,52.23],[7.02,52.35],[6.72,52.5],[7.05,52.62],[7.07,52.85],[7.2,53.2],[7.03,53.35],[7.1,53.6],[7.8,53.71],[8.1,53.6],
[8.15,53.45],[8.3,53.55],[8.55,53.55],[8.6,53.87],[9.0,53.84],[9.0,53.92],[8.85,54.05],[8.83,54.2],[8.65,54.33],[8.95,54.5],[8.7,54.72]];
const ISLANDS = [
[[13.12,54.33],[13.15,54.55],[13.4,54.68],[13.65,54.55],[13.7,54.35],[13.35,54.24]],
[[11.0,54.45],[11.05,54.54],[11.28,54.52],[11.25,54.42]],
[[8.28,54.75],[8.3,55.03],[8.42,55.03],[8.4,54.75]]];
const SEAS = [
[[5,53.42],[7.0,53.3],[9.2,53.3],[9.2,54.9],[8.62,55.0],[8.5,55.7],[5,55.7]],
[[9.4,54.83],[10.0,54.2],[10.8,53.8],[13.5,53.75],[14.3,53.9],[15.7,54.2],[15.7,55.7],[10,55.7],[9.6,55.05]]];
const FOREIGN_ISLES = [[11.4,54.78,.45,.13],[10.4,55.25,.45,.2],[12.0,55.25,.5,.3]];
// Höhen: [Länge, Breite, Radius Länge, Radius Breite, Höhe]
const HILLS = [[8.05,47.93,.32,.38,2.5],[8.3,48.6,.22,.32,1.6],[9.0,48.2,.35,.17,1.5],[9.7,48.52,.4,.15,1.3],[10.3,48.78,.3,.12,.9],
[13.15,49.05,.45,.22,2.1],[12.45,49.5,.22,.35,1.2],[11.9,50.05,.3,.15,1.7],[13.0,50.52,.7,.17,2],[10.75,50.65,.4,.13,1.6],[10.62,51.77,.33,.12,2.1],
[10.0,50.45,.2,.18,1.5],[9.2,50.5,.25,.14,1.1],[8.35,51.15,.45,.22,1.3],[8.35,50.28,.32,.09,1.1],[7.9,50.68,.3,.13,.8],[6.7,50.3,.4,.22,1.1],
[7.1,49.78,.32,.11,1.1],[7.85,49.3,.22,.22,.9],[8.85,49.62,.16,.18,.9],[9.42,49.95,.18,.18,.8],[8.75,51.98,.25,.07,.6],[9.65,51.8,.15,.12,.6],
[7.0,48.1,.2,.5,2],[14.7,50.0,1,.55,1],[14.95,50.8,.3,.08,1.4],[14.1,50.9,.2,.1,.9]];
// Flüsse: [Name, schiffbar, fließt abwärts, Punkte]
const RIVERS = [
['Hochrhein',0,1,[[9.0,47.68],[8.6,47.72],[8.2,47.6],[7.62,47.6]]],
['Rhein',1,1,[[7.62,47.6],[7.62,47.9],[7.78,48.45],[8.1,48.78],[8.3,49.0],[8.45,49.3],[8.45,49.5],[8.35,49.75],[8.28,50.0],[7.9,49.97],[7.6,50.35],[7.35,50.52],[7.1,50.73],[6.97,50.94],[6.78,51.22],[6.73,51.45],[6.55,51.7],[6.2,51.83]]],
['Elbe',1,1,[[14.2,50.92],[13.74,51.05],[13.3,51.3],[13.0,51.6],[12.65,51.86],[12.0,51.87],[11.64,52.13],[12.0,52.6],[11.75,53.0],[11.0,53.2],[10.4,53.42],[10.0,53.54],[9.5,53.62],[9.1,53.88],[8.8,53.92],[8.4,53.98]]],
['Donau',1,1,[[9.3,48.1],[9.99,48.39],[10.8,48.72],[11.42,48.76],[12.1,49.02],[12.6,48.87],[13.4,48.6]]],
['Weser',1,1,[[9.65,51.42],[9.4,51.7],[9.36,52.1],[8.92,52.29],[9.1,52.65],[9.2,52.9],[8.8,53.08],[8.5,53.3],[8.48,53.55],[8.2,53.75]]],
['Main',1,1,[[11.4,50.1],[10.9,49.9],[10.23,50.04],[9.93,49.79],[9.55,49.85],[9.15,49.97],[8.68,50.11],[8.28,50.0]]],
['Mosel',1,1,[[6.45,49.52],[6.64,49.75],[7.1,49.98],[7.3,50.15],[7.6,50.35]]],
['Neckar',1,1,[[9.06,48.52],[9.18,48.78],[9.22,49.14],[8.95,49.42],[8.7,49.41],[8.45,49.5]]],
['Oder',1,1,[[14.62,52.07],[14.48,52.35],[14.55,52.57],[14.28,52.82],[14.33,53.2]]],
['Spree und Havel',1,1,[[14.35,51.75],[14.1,52.2],[13.4,52.51],[13.05,52.4],[12.5,52.42],[12.2,52.8],[11.85,52.9]]],
['Ems',1,1,[[7.4,52.4],[7.3,52.7],[7.3,53.0],[7.25,53.33],[6.95,53.5]]],
['Mittellandkanal',1,0,[[7.4,52.4],[8.2,52.35],[8.92,52.29],[9.73,52.4],[10.8,52.43],[11.64,52.2],[11.64,52.13]]],
['Ruhr-Ems-Kanal',1,0,[[6.73,51.45],[7.3,51.58],[7.65,51.95],[7.4,52.4]]],
['Nord-Ostsee-Kanal',1,0,[[9.1,53.9],[9.7,54.28],[10.17,54.36],[10.25,54.45]]]];
const LAKES = [[9.45,47.62,4.4,1.1,20],[12.72,53.42,1.3,2.0,0],[12.45,47.88,1.0,.9,0]];
const CITIES = [['Berlin',13.4,52.52,3300],['Hamburg',10.0,53.56,1650],['München',11.57,48.14,1000],['Köln',6.96,50.94,780],['Frankfurt',8.68,50.12,620],
['Stuttgart',9.18,48.77,580],['Düsseldorf',6.78,51.23,600],['Dortmund',7.47,51.51,570],['Essen',7.01,51.46,640],['Leipzig',12.37,51.34,600],['Bremen',8.8,53.08,520],
['Dresden',13.74,51.05,500],['Hannover',9.73,52.38,520],['Nürnberg',11.08,49.45,430],['Bielefeld',8.53,52.02,260],['Bonn',7.1,50.72,240],['Münster',7.63,51.96,190],
['Karlsruhe',8.4,49.01,230],['Mannheim',8.49,49.48,290],['Augsburg',10.9,48.37,220],['Kiel',10.13,54.31,260],['Chemnitz',12.92,50.83,290],['Magdeburg',11.63,52.12,270],
['Freiburg',7.85,48.0,150],['Lübeck',10.69,53.87,230],['Erfurt',11.03,50.98,190],['Rostock',12.1,54.09,170],['Kassel',9.49,51.31,200],['Saarbrücken',6.99,49.24,150],
['Osnabrück',8.05,52.27,150],['Regensburg',12.1,49.02,125],['Würzburg',9.93,49.79,110],['Ulm',9.99,48.4,95],['Göttingen',9.93,51.54,90],['Trier',6.64,49.76,85],
['Koblenz',7.59,50.36,95],['Cottbus',14.33,51.76,85],['Schwerin',11.41,53.63,95],['Görlitz',14.97,51.15,80],['Passau',13.42,48.57,45],['Aachen',6.08,50.78,170],
['Wolfsburg',10.79,52.42,60],['Halle',11.97,51.48,270],['Flensburg',9.44,54.78,85],['Konstanz',9.17,47.68,55],['Neubrandenburg',13.26,53.56,45],['Emden',7.21,53.37,45],
['Bayreuth',11.58,49.94,60],['Stralsund',13.08,54.3,60],['Frankfurt (Oder)',14.52,52.33,60],['Kempten',10.31,47.73,50],['Rosenheim',12.13,47.86,45],
['Duisburg',6.74,51.42,480],['Wuppertal',7.18,51.25,360],['Potsdam',13.02,52.37,120],['Braunschweig',10.52,52.27,250],['Mainz',8.25,49.97,190],['Heidelberg',8.72,49.38,130],
['Heilbronn',9.22,49.14,110],['Oldenburg',8.21,53.14,140],['Paderborn',8.75,51.72,110],['Siegen',8.02,50.87,110],['Gießen',8.68,50.58,75],['Fulda',9.68,50.55,60],
['Jena',11.59,50.93,100],['Gera',12.08,50.88,120],['Zwickau',12.5,50.72,130],['Plauen',12.13,50.5,80],['Dessau',12.24,51.83,100],['Stendal',11.86,52.6,40],
['Lüneburg',10.41,53.25,60],['Celle',10.08,52.62,60],['Hildesheim',9.95,52.13,95],['Bremerhaven',8.6,53.55,120],['Wilhelmshaven',8.08,53.53,95],['Cuxhaven',8.68,53.83,45],
['Greifswald',13.38,54.07,60],['Hof',11.88,50.29,50],['Bamberg',10.89,49.89,70],['Ingolstadt',11.42,48.77,90],['Landshut',12.15,48.54,55],['Offenburg',7.94,48.47,50],
['Reutlingen',9.21,48.49,95],['Ravensburg',9.61,47.78,45],['Garmisch',11.1,47.51,27],['Kaiserslautern',7.77,49.44,100],['Suhl',10.69,50.61,45],['Eberswalde',13.82,52.83,50],
['Lingen',7.32,52.52,45],['Husum',9.07,54.47,22],['Nordhausen',10.79,51.5,50],['Schweinfurt',10.23,50.05,55],['Weiden',12.16,49.68,45],['Neuruppin',12.8,52.92,30],['Parchim',11.85,53.43,20]];
const HIGHWAYS = [['Hamburg','Lübeck'],['Hamburg','Bremen'],['Berlin','Magdeburg'],['Magdeburg','Hannover'],['Essen','Dortmund'],['Düsseldorf','Essen'],['Köln','Bonn'],
['Frankfurt','Mannheim'],['Mannheim','Karlsruhe'],['Stuttgart','Ulm'],['Ulm','Augsburg'],['Augsburg','München'],['Leipzig','Halle'],['Chemnitz','Dresden'],['Nürnberg','Bayreuth']];

// Güter: Name, Einheit, Farbe, Tarif je Einheit und Feld, Eilbedürftigkeit
const CARGO = {
pax:{n:'Fahrgäste',u:'',col:'#2f7fd1',rate:1.5,s:1.1}, post:{n:'Post',u:'Säcke',col:'#e8b400',rate:1.9,s:1.2},
kohle:{n:'Kohle',u:'t',col:'#33363d',rate:1.15,s:.3}, erz:{n:'Eisenerz',u:'t',col:'#a4502f',rate:1.25,s:.3}, stahl:{n:'Stahl',u:'t',col:'#7f96a8',rate:1.9,s:.5},
holz:{n:'Holz',u:'t',col:'#8d6137',rate:1.2,s:.4}, moebel:{n:'Möbel',u:'Kisten',col:'#c98d4e',rate:2.2,s:.7}, korn:{n:'Getreide',u:'t',col:'#d9b84a',rate:1.25,s:.6},
bier:{n:'Getränke',u:'Fässer',col:'#b8741a',rate:2.2,s:.9}, oel:{n:'Rohöl',u:'m³',col:'#4a3f55',rate:1.3,s:.3}, waren:{n:'Konsumgüter',u:'Kisten',col:'#c23f8e',rate:2.4,s:1},
auto:{n:'Autos',u:'',col:'#c93a32',rate:3.1,s:.8}};
const CITY_WANTS = ['pax','post','moebel','bier','waren','auto'];
const INDUSTRY = {
zeche:{n:'Zeche',out:['kohle'],prod:190}, erzgrube:{n:'Erzgrube',out:['erz'],prod:160}, forst:{n:'Forstbetrieb',out:['holz'],prod:140},
hof:{n:'Landgut',out:['korn'],prod:135}, oelhafen:{n:'Ölterminal',out:['oel'],prod:210}, kraftwerk:{n:'Kraftwerk',in:['kohle']},
stahlwerk:{n:'Stahlwerk',in:['kohle','erz'],out:['stahl'],k:1.4,all:1}, autowerk:{n:'Autowerk',in:['stahl'],out:['auto'],k:.8},
saegewerk:{n:'Möbelwerk',in:['holz'],out:['moebel'],k:.8}, brauerei:{n:'Brauerei',in:['korn'],out:['bier'],k:.9}, chemie:{n:'Chemiewerk',in:['oel'],out:['waren'],k:.8}};
const PLANTS = [['zeche','Recklinghausen',7.3,51.7],['zeche','Moers',6.5,51.52],['zeche','Lausitz',14.25,51.52],['zeche','Saarrevier',7.15,49.38],['zeche','Ville',6.5,50.9],['zeche','Borna',12.5,51.1],
['erzgrube','Salzgitter',10.3,52.08],['erzgrube','Siegerland',8.05,50.87],['erzgrube','Amberg',11.85,49.45],['erzgrube','Annaberg',12.9,50.62],
['stahlwerk','Duisburg',6.88,51.6],['stahlwerk','Peine',10.25,52.3],['stahlwerk','Oderland',14.4,52.18],['stahlwerk','Dillingen',6.75,49.37],
['kraftwerk','Spreeufer',13.65,52.4],['kraftwerk','Heilbronn',9.3,49.1],['kraftwerk','Hanau',8.95,50.15],['kraftwerk','Isartal',11.8,48.25],['kraftwerk','Unterelbe',9.75,53.68],['kraftwerk','Weserbergland',9.45,52.05],
['autowerk','Allertal',10.9,52.5],['autowerk','Neckartal',9.3,48.68],['autowerk','Ingolstadt',11.5,48.84],['autowerk','Zwickau',12.45,50.72],
['forst','Nordschwarzwald',8.35,48.45],['forst','Bayerwald',12.95,49.0],['forst','Harz',10.95,51.7],['forst','Sauerland',8.2,51.25],['forst','Thüringer Wald',10.7,50.55],['forst','Heide',10.0,52.98],
['saegewerk','Breisgau',7.85,48.22],['saegewerk','Oberpfalz',12.2,49.2],['saegewerk','Leinetal',9.95,51.68],['saegewerk','Lüneburg',10.45,53.25],['saegewerk','Lippe',8.85,51.93],
['hof','Börde',11.3,52.05],['hof','Gäuboden',12.7,48.75],['hof','Mecklenburg',12.5,53.75],['hof','Münsterland',7.9,52.12],['hof','Uckermark',13.8,53.2],['hof','Holstein',9.9,54.12],['hof','Wetterau',8.85,50.32],['hof','Hohenlohe',9.75,49.3],
['brauerei','Oberbayern',11.45,48.02],['brauerei','Hellweg',7.65,51.55],['brauerei','Franken',10.95,49.8],['brauerei','Alster',10.12,53.68],['brauerei','Heidesand',13.9,51.15],['brauerei','Fulda',9.65,50.55],
['oelhafen','Jade',8.0,53.5],['oelhafen','Warnow',12.2,54.12],['chemie','Rheinpfalz',8.3,49.42],['chemie','Saaletal',12.0,51.32],['chemie','Emscher',7.15,51.55]];

const MODES = {rail:{n:'Zug',st:'Bahnhof',rad:4,cost:55000}, road:{n:'Straße',st:'Bushaltestelle',rad:3,cost:14000}, tram:{n:'Straßenbahn',st:'Tramhaltestelle',rad:2,cost:9000}, water:{n:'Schiff',st:'Hafen',rad:5,cost:80000}, air:{n:'Flugzeug',st:'Flughafen',rad:7,cost:420000}};
// Fahrzeuge: Modus, Name, Baujahr, km/h, Preis, Jahreskosten, Kapazitätsfaktor, max. Wagen, Modell
const MODELS = [
{id:'r1',m:'rail',n:'Dampflok Bergfalke',y:1940,v:95,p:70000,run:9000,max:6,g:'steam'}, {id:'r2',m:'rail',n:'Diesellok Rotmilan',y:1958,v:125,p:115000,run:11000,max:8,g:'diesel'},
{id:'r3',m:'rail',n:'E-Lok Eisvogel',y:1969,v:165,p:190000,run:13000,max:10,g:'elok'}, {id:'r4',m:'rail',n:'Schnellzug Mauersegler',y:1990,v:280,p:520000,run:30000,max:10,g:'fast',only:['pax','post']},
{id:'r5',m:'rail',n:'Güterlok Wisent',y:2004,v:180,p:340000,run:17000,max:14,g:'elok'},
{id:'s1',m:'road',n:'Rundhauber 50',y:1940,v:62,p:14000,run:2600,cap:1,g:'road'}, {id:'s2',m:'road',n:'Frontlenker 70',y:1968,v:88,p:26000,run:3600,cap:1.7,g:'road'}, {id:'s3',m:'road',n:'Stromer 20',y:2018,v:100,p:52000,run:3000,cap:2.4,g:'road'},
{id:'t1',m:'tram',n:'Zweiachser Spatz',y:1940,v:50,p:32000,run:3200,cap:1.6,g:'tram',only:['pax']}, {id:'t2',m:'tram',n:'Gelenkwagen Amsel',y:1962,v:70,p:64000,run:4600,cap:3,g:'tram',only:['pax']}, {id:'t3',m:'tram',n:'Niederflurbahn Schwalbe',y:1994,v:85,p:120000,run:6200,cap:4.5,g:'tram',only:['pax']},
{id:'w1',m:'water',n:'Lastkahn Lotte',y:1940,v:42,p:95000,run:9000,cap:12,g:'ship'}, {id:'w2',m:'water',n:'Motorschiff Hanna',y:1978,v:60,p:210000,run:14000,cap:22,g:'ship'},
{id:'a1',m:'air',n:'Propeller Kranich 4',y:1948,v:420,p:260000,run:34000,cap:2.2,g:'plane',only:['pax','post']}, {id:'a2',m:'air',n:'Düsenjet Habicht',y:1968,v:640,p:620000,run:62000,cap:5,g:'plane',only:['pax','post']}, {id:'a3',m:'air',n:'Breitrumpf Albatros',y:2003,v:680,p:1200000,run:90000,cap:9,g:'plane',only:['pax','post']}];
const UNIT = {pax:40,post:30};           // je Wagen; sonst 26
const SPEED = 45;                        // km/h je Feld und Tag
const PLATFORM = 25000, MAXPLAT = 12;    // Preis je weiterem Bahnsteig, höchste Zahl je Bahnhof
