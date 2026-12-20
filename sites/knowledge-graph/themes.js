// 默认选项可填 auto 或 presets 中的任一键。auto 只读取 Kratos 的明暗偏好。
const defaultPreset = 'auto'
const blogPresets = { light:'day', dark:'dusk' }
const blogFonts = {
  bodyFont: '"Noto Sans SC","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Segoe UI",sans-serif',
  titleFont: '"Cormorant Garamond","Noto Serif SC","Songti SC","STSong","SimSun",Georgia,serif',
}

// The same tokens drive CSS and canvas. Topic colors are six-digit hex.
const daylight = {
  ...blogFonts,
  bg:'#eef4fa', ink:'#1e293b', muted:'#526071', accent:'#2589d0', accentInk:'#1268a6', secondary:'#e07a5f',
  page:'linear-gradient(#f0f8ff19,#e4f3ff12), var(--landscape)',
  nav:'#ffffffb3', panel:'#ffffffc4', raised:'#fffffff2', rim:'#ffffffbd', line:'#64748b30',
  shadow:'0 8px 32px #1f38581a, 0 2px 6px #1f38580d, inset 0 1px #ffffffe0',
  glass:'blur(16px) saturate(148%)', radius:'16px', pill:'999px',
  sheet:'linear-gradient(150deg,#ffffffd6,#f6fcffbd 52%,#edf6ffdb)',
  grid:'#487caa21', blur:'blur(12px)', scrim:'#1b344d47',
  label:'#2c4358', labelSoft:'#405973', halo:'#f6fcffed', hub:'#ffffff',
  nodeEdge:'#ffffffed', nodeShine:'#ffffff32', hubFade:'c9', aura:'16', glow:'35',
  edgeAlpha:.55, twigAlpha:.48, inactive:.19,
  ai:'#8459d7', backend:'#207fca', tools:'#0c9983', patterns:'#dd792a',
  gaming:'#d55289', mindset:'#bb8a12', other:'#64748b', tag:'#377cba'
}
const twilight = {
  ...daylight,
  bg:'#0d1322', ink:'#e6edf6', muted:'#b2bfd1', accent:'#64b5f6', accentInk:'#91cbff', secondary:'#f4976c',
  page:'linear-gradient(#0a101e94,#0a101e85), var(--landscape)',
  nav:'#0f1522c7', panel:'#141b2ac9', raised:'#182338f7', rim:'#ffffff26', line:'#b6c6d930',
  shadow:'0 12px 36px #0003, 0 2px 8px #0002, inset 0 1px #ffffff18',
  sheet:'linear-gradient(145deg,#0d1b2cda,#122037da 55%,#0e172ad9)',
  grid:'#95b4dc23', scrim:'#04091599',
  label:'#ecf4ff', labelSoft:'#c4d2e5', halo:'#111f34e8', hub:'#121e34',
  nodeEdge:'#ffffffe0', nodeShine:'#ffffff22', hubFade:'59', aura:'23', glow:'55',
  edgeAlpha:.53, twigAlpha:.42, inactive:.22,
  ai:'#b399ff', backend:'#64b5f6', tools:'#4edcbf', patterns:'#ffb46c',
  gaming:'#fa87bc', mindset:'#f8d975', other:'#a7c2d6', tag:'#9dcfff'
}
const starFont='"Segoe UI Variable","Segoe UI","PingFang SC","Microsoft YaHei UI",sans-serif'
const presets = {
  day: { name:'晴空玻璃', scheme:'light', tokens:daylight },
  dusk: { name:'暮色玻璃', scheme:'dark', tokens:twilight },
  stars: {
    name:'原版星图', scheme:'dark',
    tokens:{
      ...twilight, bodyFont:starFont, titleFont:starFont,
      bg:'#080b13', ink:'#eef2ff', muted:'#a4afc7', accent:'#929aff', accentInk:'#c3c8ff', secondary:'#b995ff',
      page:'none', nav:'#0d111c', panel:'#101522f5', raised:'#151b2afe', rim:'#ffffff1c', line:'#ffffff1c',
      shadow:'0 10px 34px #0003, inset 0 1px #ffffff03', glass:'none', radius:'14px', pill:'10px',
      sheet:'transparent', grid:'#8aa1ce22', blur:'none', scrim:'#01030abd',
      label:'#e3e9fc', labelSoft:'#b1bdd3', halo:'#080c16ed', hub:'#101523',
      nodeEdge:'#ffffff88', nodeShine:'#ffffff19', hubFade:'48', aura:'1d', glow:'58',
      edgeAlpha:.47, twigAlpha:.38, inactive:.23,
      ai:'#a280ff', backend:'#519cff', tools:'#36d6ae', patterns:'#ffad5b',
      gaming:'#f276b5', mindset:'#f3d463', other:'#a7c2d6', tag:'#9eaaff'
    }
  }
}
