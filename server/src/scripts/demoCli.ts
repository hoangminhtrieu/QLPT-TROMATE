import { cleanHcmcDemoData, getHcmcDemoStatus, seedHcmcDemoData } from './hcmcDemoSeed.js'

async function main() {
  const mode = (process.argv[2] || 'status').toLowerCase()
  if (mode === 'seed') {
    const res = await seedHcmcDemoData()
    console.log(JSON.stringify({ action: 'demo:seed', ...res }, null, 2))
  } else if (mode === 'clean') {
    const res = await cleanHcmcDemoData()
    console.log(JSON.stringify({ action: 'demo:clean', ...res }, null, 2))
  } else {
    const res = await getHcmcDemoStatus()
    console.log(JSON.stringify({ action: 'demo:status', ...res }, null, 2))
  }
}

main().catch((err) => {
  console.error('Demo CLI error:', err)
  process.exit(1)
})
