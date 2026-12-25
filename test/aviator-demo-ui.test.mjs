import test from 'node:test';
import assert from 'node:assert/strict';

class FakeClassList {
  constructor() { this.values = new Set(); }
  add(...names) { for (const name of names) this.values.add(name); }
  remove(...names) { for (const name of names) this.values.delete(name); }
  contains(name) { return this.values.has(name); }
  toggle(name, force) {
    const shouldAdd = force === undefined ? !this.values.has(name) : Boolean(force);
    if (shouldAdd) this.values.add(name);
    else this.values.delete(name);
    return shouldAdd;
  }
}

class FakeElement {
  constructor(id = '') {
    this.id = id;
    this.value = '';
    this.textContent = '';
    this.className = '';
    this.classList = new FakeClassList();
    this.listeners = new Map();
    this.children = [];
    this.attributes = new Map();
    this.disabled = false;
    this.hidden = false;
    this.checked = false;
  }
  addEventListener(type, listener) { this.listeners.set(type, listener); }
  dispatch(type, event = {}) { this.listeners.get(type)?.({ type, target: this, ...event }); }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = [...children]; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  focus() {}
}

test('Aviator opens directly into a two-slot local game: countdown, manual and auto collection, crash, reset', async () => {
  const saved = new Map(['document', 'crypto', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame']
    .map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const elements = new Map();
  const getElement = id => {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id);
  };
  let now = 0;
  let nextFrameId = 1;
  const uniforms = [0.75, 0.5];
  const frames = new Map();
  const fakeDocument = {
    getElementById: getElement,
    createElement: tag => new FakeElement(tag),
    addEventListener() {}
  };
  const fakeCrypto = {
    getRandomValues(array) {
      const sample = uniforms.shift() ?? 0.5;
      array[0] = Math.floor(sample * 0x100000000);
      return array;
    }
  };
  const fakePerformance = { now: () => now };
  const fakeRequestAnimationFrame = callback => {
    const id = nextFrameId++;
    frames.set(id, callback);
    return id;
  };
  const fakeCancelAnimationFrame = id => frames.delete(id);
  for (const [name, value] of Object.entries({
    document: fakeDocument,
    crypto: fakeCrypto,
    performance: fakePerformance,
    requestAnimationFrame: fakeRequestAnimationFrame,
    cancelAnimationFrame: fakeCancelAnimationFrame
  })) {
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }

  const flushFrame = at => {
    const next = frames.entries().next().value;
    assert.ok(next, 'a scheduled local round has an animation frame');
    const [id, callback] = next;
    frames.delete(id);
    now = at;
    callback(at);
  };

  try {
    getElement('stake-1').value = '1.00';
    getElement('stake-2').value = '1.00';
    getElement('target-1').value = '2.00';
    getElement('target-2').value = '2.00';
    getElement('client-viewer').hidden = true;

    await import('../games/23-aviator/demo.js?ui-test=two-slots');

    const slot1 = getElement('slot-action-1');
    const slot2 = getElement('slot-action-2');
    assert.equal(getElement('balance-value').textContent, '30,000.00');
    assert.equal(getElement('round-status').textContent, 'Поставь виртуальную ставку в одном или обоих слотах, чтобы начать раунд.');

    slot1.dispatch('click');
    assert.equal(getElement('balance-value').textContent, '29,999.00');
    assert.equal(getElement('action-title-1').textContent, 'ОТМЕНИТЬ');
    getElement('auto-mode-2').dispatch('click');
    slot2.dispatch('click');
    assert.equal(getElement('balance-value').textContent, '29,998.00');
    assert.equal(getElement('reset-demo').disabled, true);

    flushFrame(1400);
    assert.equal(getElement('round-count').textContent, '1');
    assert.equal(getElement('action-title-1').textContent, 'ЗАБРАТЬ');
    assert.equal(getElement('action-title-2').textContent, 'ЗАБРАТЬ');

    now = 2900;
    slot1.dispatch('click');
    assert.equal(getElement('balance-value').textContent, '29,999.34');
    assert.match(getElement('slot-state-1').textContent, /Сбор 1\.34×/);

    flushFrame(4900);
    assert.equal(getElement('balance-value').textContent, '30,001.34');
    assert.match(getElement('slot-state-2').textContent, /Сбор 2\.00×/);

    flushFrame(9000);
    assert.match(getElement('round-status').textContent, /Крах на 3\.96×/);
    assert.equal(getElement('recent-crashes').children.length, 1);
    assert.equal(getElement('bet-history').children.length, 2);

    slot1.dispatch('click');
    flushFrame(10400);
    flushFrame(15400);
    assert.match(getElement('round-status').textContent, /Крах на 1\.98×/);
    assert.equal(getElement('round-count').textContent, '2');
    assert.equal(getElement('win-count').textContent, '2');
    assert.equal(getElement('loss-count').textContent, '1');
    assert.equal(getElement('balance-value').textContent, '30,000.34');

    getElement('reset-demo').dispatch('click');
    assert.equal(getElement('balance-value').textContent, '30,000.00');
    assert.equal(getElement('round-count').textContent, '0');
    assert.equal(getElement('recent-crashes').children.length, 1);
    assert.equal(getElement('bet-history').children.length, 1);
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
