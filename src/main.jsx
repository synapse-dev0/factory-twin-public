import React from 'react'
import {createRoot} from 'react-dom/client'
import {App} from './rig/App.jsx'
import {ErrorBoundary} from './rig/ErrorBoundary.jsx'
import {preloadPlant} from './rig/view.js'
import sans from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline'
import digits from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2?inline'
import regular from './rig/fonts/SC-Regular.otf?inline'
import medium from './rig/fonts/SC-Medium.otf?inline'
import bold from './rig/fonts/SC-Bold.otf?inline'

// Decode binary assets while the sign fonts and the initial UI are loading.
preloadPlant()

// The signage is painted into canvas textures once. Resolve the embedded fonts
// before mounting, even on machines without any local Simplified Chinese fonts.
const faces = [
  ['Inter',sans,'100 900'],['Plex Mono',digits,'500'],
  ['Noto SC Twin',regular,'400'],['Noto SC Twin',medium,'500'],['Noto SC Twin',bold,'700']
]
const fontsReady=Promise.allSettled(faces.map(async ([family,url,weight])=>{
  const face=new FontFace(family,'url('+url+')',{weight,display:'swap'})
  document.fonts.add(face)
  await face.load()
}))
Promise.race([fontsReady,new Promise(resolve=>setTimeout(resolve,1500))])
  .then(()=>createRoot(document.getElementById('root')).render(<ErrorBoundary scope="root"><App/></ErrorBoundary>))
