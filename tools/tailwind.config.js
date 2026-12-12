module.exports = {
  content: ['./index.html', './js/**/*.js'],
  // classes the app used before JS views were scanned; kept so nothing that looked right goes missing
  safelist: ["antialiased", "backdrop-filter", "bg-amber-200/70", "bg-amber-50/60", "bg-amber-600/90", "bg-emerald-700", "bg-emerald-700/90", "bg-red-100", "bg-stone-700", "bg-white/70", "bg-yellow-50", "border-warmborder/70", "ease-in-out", "flex-nowrap", "font-black", "from-amber-50", "from-amber-500", "from-emerald-50", "from-red-50", "from-stone-100", "gap-3.5", "h-11", "h-[92px]", "items-stretch", "max-h-44", "max-h-[calc(100vh-110px)]", "max-w-[200px]", "min-h-[210px]", "pb-20", "text-3xl", "text-amber-800/80", "text-blue-900", "text-stone-700", "text-yellow-800", "text-zinc-300", "text-zinc-900", "to-orange-50/40", "to-orange-50/50", "to-orange-500", "to-teal-50/40", "top-[72px]", "via-amber-50/70", "via-emerald-50/60", "via-rose-50/70", "w-[92px]"],
  theme: { extend: {
    colors: { alabaster:'#F7F6F2', surface:'#FFFFFF', warmborder:'#E7E5DF', ink:'#18181B', muted:'#64625D', crimson:'#E63946', emeraldpro:'#10B981', amberpro:'#D97706' },
    fontFamily: { sans: ['Poppins', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'] }
  } }
};
