const paths={
 gear:'M10 2h4l.5 3 2.1 1.2 2.9-1 2 3.5-2.4 2v2.6l2.4 2-2 3.5-2.9-1-2.1 1.2-.5 3h-4l-.5-3-2.1-1.2-2.9 1-2-3.5 2.4-2v-2.6l-2.4-2 2-3.5 2.9 1L9.5 5z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 card:'M3 5h15l3 3v11H3z M7 9h.5 M11 9h.5 M7 15h.5 M15 15h.5 M11 12h.5 M15 12h.5',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 11v5m0-9v.6',
 picture:'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01',
 state:'M4 5h16v14H4zM4 9.7h16M4 14.3h16M9.5 5v14',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
 down:'M6 9l6 6 6-6', expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 plus:'M5 12h14m-7-7v14',minus:'M5 12h14',
 focus:'M3 9V6a3 3 0 0 1 3-3h3m6 0h3a3 3 0 0 1 3 3v3m0 6v3a3 3 0 0 1-3 3h-3m-6 0H6a3 3 0 0 1-3-3v-3M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0zM12 6v4',
 reset:'M3 10a9 9 0 1 1 2 8 M3 4v6h6',step:'M5 5l10 7-10 7zM19 5v14',
 speed:'M3 18a10 10 0 1 1 18 0M12 15l5-6M6 12l1 1m4-6v1',
 play:'M6 4l13 8-13 8z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 book:'M12 6v14M12 6C9 4 6 4 3 5v13c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 1',
 close:'M6 6l12 12M6 18 18 6',check:'M5 12l4 4L19 6',
}
export function icon(key){
  return '<svg width="20" height="20" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(key)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
