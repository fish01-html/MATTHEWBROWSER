export const catalog = [
  {id:'tubi',name:'Tubi',category:'watch',url:'https://tubitv.com/',mark:'tubi',tone:'yellow',description:'Free movies and TV shows with ads.',tag:'Free, ad-supported'},
  {id:'pluto',name:'Pluto TV',category:'watch',url:'https://pluto.tv/',mark:'pluto',tone:'purple',description:'Live TV channels and on-demand movies.',tag:'Free, ad-supported'},
  {id:'plex',name:'Plex',category:'watch',url:'https://watch.plex.tv/',mark:'plex',tone:'gold',description:'Movies and shows, with a free ad-supported catalog.',tag:'Movies & TV'},
  {id:'youtube',name:'YouTube',category:'watch',url:'https://www.youtube.com/',mark:'▶',tone:'red',description:'Videos, music and live streams.',tag:'Video'},
  {id:'archive-films',name:'Archive Films',category:'watch',url:'https://archive.org/details/movies',mark:'▥',tone:'paper',description:'Public-domain films and classic TV from the Internet Archive.',tag:'Free to watch'},
  {id:'vimeo',name:'Vimeo',category:'watch',url:'https://vimeo.com/watch',mark:'V',tone:'blue',description:'Short films, animation and creator videos.',tag:'Video'},
  {id:'luna',name:'Amazon Luna',category:'play',url:'https://luna.amazon.com/',mark:'luna',tone:'violet',description:'Cloud gaming. Needs an Amazon account.',tag:'Account needed'},
  {id:'crazy',name:'CrazyGames',category:'play',url:'https://www.crazygames.com/',mark:'CG',tone:'purple',description:'Free games that run in the browser.',tag:'Browser games'},
  {id:'poki',name:'Poki',category:'play',url:'https://poki.com/',mark:'P',tone:'blue',description:'Free browser games, no download.',tag:'Browser games'},
  {id:'itch',name:'itch.io',category:'play',url:'https://itch.io/games/html5',mark:'itch',tone:'coral',description:'Indie games that play in the browser.',tag:'Indie games'},
  {id:'newgrounds',name:'Newgrounds',category:'play',url:'https://www.newgrounds.com/games',mark:'N',tone:'orange',description:'Flash-era classics and new browser games.',tag:'Browser games'},
  {id:'chess',name:'Chess.com',category:'play',url:'https://www.chess.com/',mark:'♞',tone:'green',description:'Play chess online and solve puzzles.',tag:'Chess'},
  {id:'lichess',name:'Lichess',category:'play',url:'https://lichess.org/',mark:'♞',tone:'paper',description:'Free chess with no account needed to play.',tag:'Chess'},
  {id:'duck',name:'DuckDuckGo',category:'explore',url:'https://duckduckgo.com/',mark:'D',tone:'orange',description:'Web search.',tag:'Search'},
  {id:'wiki',name:'Wikipedia',category:'explore',url:'https://en.wikipedia.org/',mark:'W',tone:'paper',description:'The free encyclopedia.',tag:'Reference'},
  {id:'bing',name:'Bing',category:'explore',url:'https://www.bing.com/',mark:'b',tone:'blue',description:'Web search.',tag:'Search'},
  {id:'archive',name:'Internet Archive',category:'explore',url:'https://archive.org/',mark:'▥',tone:'paper',description:'Books, audio, video and old web pages.',tag:'Digital library'}
];
export function filterCatalog(category,query='') {
  const q=query.trim().toLowerCase();
  return catalog.filter(item=>(category==='all'||item.category===category)&&`${item.name} ${item.description} ${item.tag}`.toLowerCase().includes(q));
}
