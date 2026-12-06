import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

export async function capture(send, evaluate, name) {
  await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  const png = Buffer.from(data, 'base64');
  assert.equal(png.readUInt32BE(16), 1280);
  assert.equal(png.readUInt32BE(20), 720);
  await writeFile(new URL('../shots/p2-' + name + '.png', import.meta.url), png);
}

export async function browserChecks({ open, send, evaluate }) {
  const key = (code, type, autoRepeat = false) => send('Input.dispatchKeyEvent',
    { type, code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, autoRepeat,
      ...(code === 'Enter' ? { windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : '' } : {}) });
  async function tap(code) {
    await key(code, 'keyDown');
    await key(code, 'keyUp');
  }
  async function click(id) {
    const point = await evaluate(`(() => {
      const b = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    })()`);
    for (const type of ['mousePressed', 'mouseReleased'])
      await send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  }
  const check = async expression => assert.ok(await evaluate(expression), expression);
  const clean = async () => assert.deepEqual(await evaluate('window.__errors'), []);

  // Real frame timing, physical clicks and a deliberate reading pause on each screen.
  const { identifier } = await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    Object.defineProperty(window, 'localStorage', { get() { throw new Error('Storage blocked by QA'); } });
    window.AudioContext = class extends AudioContext {
      constructor(...args) { super(...args); window.qaContext = this; }
    };
  ` });
  await open('?seed=7');
  await delay(1200);
  await click('title-controls');
  await delay(1500);
  await check('!controls.hidden && document.activeElement.id === "back"');
  await click('back');
  await click('start');
  await delay(1200);
  await check('qaContext.state === "running"');
  const other = await send('Target.createTarget', { url: 'about:blank' });
  try {
    await send('Target.activateTarget', { targetId: other.targetId });
    for (let n = 0; n < 50 && await evaluate('pause.hidden'); n++) await delay(40);
    await check('!pause.hidden');
  } finally {
    await send('Target.closeTarget', { targetId: other.targetId });
    await send('Page.bringToFront');
  }
  await check('document.activeElement.id === "resume"');
  await delay(100);
  await check('qaContext.state === "suspended"');
  await click('mute');
  await check('mute.getAttribute("aria-pressed") === "true"');
  await click('pause-controls');
  await delay(1000);
  await tap('Escape');
  await click('resume');
  await delay(100);
  await check('qaContext.state === "running"');
  await tap('Escape');
  await click('quit');
  await check('!title.hidden && document.activeElement.id === "start"');
  await clean();

  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier });

  // Hold an early R across the ready boundary: repeat events cannot broadcast.
  await open('?debug=1&manual=1&seed=7');
  await key('KeyW', 'keyDown');
  await key('KeyR', 'keyDown');
  await evaluate('for (let i = 0; i < 365; i++) __step()');
  await key('KeyR', 'keyDown', true);
  await evaluate('__step()');
  await check('__pelican().echoTicks === null && __pelican().tapeSamples === 60');
  await key('KeyR', 'keyUp');
  await tap('KeyR');
  await evaluate('__step()');
  await check('__pelican().targets.includes("echo")');
  await tap('Escape');
  const tick = await evaluate('__pelican().ticks');
  await evaluate('__step({ up: true })');
  assert.equal(await evaluate('__pelican().ticks'), tick);
  await tap('KeyM');
  await check('__pelican().muted');
  await tap('KeyM');
  await check('!__pelican().muted');
  await tap('Escape');
  await evaluate('__step()');
  await check('__pelican().player.speed < 190 && !__pelican().walker');
  await key('KeyW', 'keyUp');
  await tap('Escape');
  await click('quit');
  await tap('Enter');
  await check('__pelican().ticks === 0 && __pelican().player.x === 286 && __pelican().tapeSamples === 0');
  await clean();

  // Every active call can be abandoned, including the on-foot hold and deadline retry.
  for (const type of ['escape', 'sabotage']) {
    await open('?debug=1&manual=1&call=' + type);
    if (type === 'escape') {
      await evaluate('for(let i=0; i<4499; i++) __step({up:true})');
      await check('__pelican().recoveries === 0 && __pelican().callTicks === 4499');
      await check('__step({up:true}).at(-1).type === "timeout" && __pelican().callTicks === 0');
      await evaluate('for(let i=0; i<1200 && __pelican().recoveries === 1; i++) __step({})');
      await check('__pelican().recoveries === 2 && __pelican().callTicks === 0 && __pelican().wanted === 2');
    } else {
      await evaluate('__step({interactPressed:true})');
      await check('__pelican().walker && __step({replay:true}).length === 0');
    }
    await tap('Escape');
    await click('quit');
    await click('start');
    await check('__pelican().call.type === "delivery" && __pelican().ticks === 0 && __pelican().recoveries === 0');
    await clean();
  }

  await open('?debug=1&seed=7&scene=delivery');
  await tap('Escape');
  await click('quit');
  await click('start');
  await delay(200);
  await check('__pelican().ticks > 0 && __pelican().player.x === 286');
  await clean();

  for (const endAt of ['upgrade', 'offer']) {
    await open('?debug=1&manual=1&seed=7');
    await evaluate(`for(let i=0; i<600 && __pelican().mode === 'play'; i++) {
      const brake = __pelican().player.x >= 1290;
      __step({ up: !brake, handbrake: brake });
    }`);
    await check('__pelican().mode === "upgrade" && __pelican().wanted > 0');
    if (endAt === 'offer') {
      await tap('ArrowRight');
      await check('document.activeElement.id === "tires"');
      await tap('Enter');
      await check('__pelican().cash === 10 && __pelican().mode === "offer"');
      await key('Enter', 'keyDown', true);
      await key('Enter', 'keyUp');
      await check('__pelican().mode === "offer"');
    }
    await click('quit-' + endAt);
    await click('start');
    await check('__pelican().fees === 0 && __pelican().cash === 0 && __pelican().upgrade === null');
    await clean();
  }
}

