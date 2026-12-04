// Felles standardinnhold og hjelpere. [nøkkel, ledetekst, standardverdi]
window.FELT = [
  ['tittel','Stor overskrift','Nybakt hver dag'],
  ['ingress','Tekst under overskriften','Brød, boller og kaker fra Baker Mjelde.'],
  ['merke','Liten håndskrevet tekst over overskriften','Velkommen til'],
  ['knapp','Tekst på knappen','Se utvalget'],
  ['banner','Banner helt øverst (tomt = skjult)',''],
  ['velkomst','Stor velkomsttekst','Velkommen til Baker Mjelde. Her finner du brød, boller og kaker.'],
  ['om','Om oss','Kommer snart.'],
  ['hverdag','Åpningstider mandag–fredag','Kommer snart'],
  ['lordag','Åpningstider lørdag','Kommer snart'],
  ['sondag','Åpningstider søndag','Kommer snart'],
  ['adresse','Adresse','Kommer snart'],
  ['telefon','Telefon','Kommer snart'],
  ['epost','E-post','Kommer snart']
];
window.STANDARD_FLISER = [
  {merke:'Noe søtt',tittel:'Boller og søtt',knapp:'Se utvalget',lenke:'#kategori-1',bilde:''},
  {merke:'Til feiringen',tittel:'Kaker',knapp:'Se kakene',lenke:'#kategori-2',bilde:''}
];
window.STANDARD_KATEGORIER = ['Brød','Boller og søtt','Kaker'].map(navn=>({navn,bilde:'',produkter:[]}));
window.bildeUrl = id => '/api/content?bilde=' + encodeURIComponent(id);
window.el = (tag, klasse, tekst) => { const e=document.createElement(tag); if(klasse)e.className=klasse; if(tekst)e.textContent=tekst; return e; };
