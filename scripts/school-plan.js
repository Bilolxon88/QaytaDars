import { get, save } from '../server/store.js';

const [code, plan] = process.argv.slice(2);
if (!code || !['school', 'free'].includes(plan)) {
  console.error('npm run school-plan -- SINF_KODI school|free');
  process.exit(1);
}
try {
  const room = await get('classes', code.toUpperCase());
  if (!room) throw new Error('Sinf topilmadi.');
  await save('classes', { ...room, plan });
  console.log(`${room.name}: ${plan}`);
  process.exit(0);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
