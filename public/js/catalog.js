export const catalog = [
  {id:'tubi',name:'Tubi',category:'watch',url:'https://tubitv.com/',mark:'tubi',tone:'yellow',description:'Movies and TV, on demand.',tag:'Free with ads'},
  {id:'pluto',name:'Pluto TV',category:'watch',url:'https://pluto.tv/',mark:'pluto',tone:'purple',description:'Live channels. Movie-night finds.',tag:'Free with ads'},
  {id:'plex',name:'Plex',category:'watch',url:'https://watch.plex.tv/',mark:'plex',tone:'gold',description:'Find your next movie or series.',tag:'Movies & TV'},
  {id:'youtube',name:'YouTube',category:'watch',url:'https://www.youtube.com/',mark:'▶',tone:'red',description:'Creators, videos and more.',tag:'Video'},
  {id:'luna',name:'Amazon Luna',category:'play',url:'https://luna.amazon.com/',mark:'luna',tone:'violet',description:'Your cloud gaming destination.',tag:'Cloud gaming'},
  {id:'crazy',name:'CrazyGames',category:'play',url:'https://www.crazygames.com/',mark:'CG',tone:'purple',description:'Jump into browser games.',tag:'Browser games'},
  {id:'itch',name:'itch.io',category:'play',url:'https://itch.io/',mark:'itch',tone:'coral',description:'Explore independent games.',tag:'Indie games'},
  {id:'chess',name:'Chess.com',category:'play',url:'https://www.chess.com/',mark:'♞',tone:'green',description:'Make your next move.',tag:'Chess'},
  {id:'duck',name:'DuckDuckGo',category:'explore',url:'https://duckduckgo.com/',mark:'D',tone:'orange',description:'A starting point for your search.',tag:'Search'},
  {id:'wiki',name:'Wikipedia',category:'explore',url:'https://en.wikipedia.org/',mark:'W',tone:'paper',description:'Follow your curiosity.',tag:'Read & learn'},
  {id:'bing',name:'Bing',category:'explore',url:'https://www.bing.com/',mark:'b',tone:'blue',description:'Search, discover and explore.',tag:'Search'},
  {id:'archive',name:'Internet Archive',category:'explore',url:'https://archive.org/',mark:'▥',tone:'paper',description:'Books, media and web history.',tag:'Digital library'}
];
export function filterCatalog(category,query='') {
  const q=query.trim().toLowerCase();
  return catalog.filter(item=>(category==='all'||item.category===category)&&`${item.name} ${item.description} ${item.tag}`.toLowerCase().includes(q));
}
