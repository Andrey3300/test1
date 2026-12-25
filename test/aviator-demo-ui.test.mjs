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

test('local Aviator UI supports manual cashout, auto-cashout, busts, and reset using only virtual credits', async () => {
  const saved = new Map(['document', 'crypto', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame']
    .map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const elements = new Map();
  const getElement = id => {
    if (!elements.has(id)) elements.set(id, new FakeElement(id));
    return elements.get(id);
  };
  let now = 0;
  let nextFrameId = 1;
  let uniforms = [0.75, 0.75, 0.5];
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
    assert.ok(next, 'a running round schedules an animation frame');
    const [id, callback] = next;
    frames.delete(id);
    callback(at);
  };

  try {
    getElement('bet-amount').value = '10.00';
    getElement('cashout-target').value = '2.00';
    getElement('client-viewer').hidden = true;

    await import('../games/23-aviator/demo.js?ui-test=1');

    const action = getElement('round-action');
    action.dispatch('click');
    assert.equal(getElement('balance-value').textContent, '990.00');
    assert.equal(action.textContent, 'Cash out now');

    now = 1500;
    action.dispatch('click');
    assert.equal(getElement('balance-value').textContent, '1,003.40');
    assert.match(getElement('round-status').textContent, /Collected at 1\.34×/);

    getElement('auto-cashout').checked = true;
    now = 2000;
    action.dispatch('click');
    assert.equal(getElement('balance-value').textContent, '993.40');
    now = 5500;
    flushFrame(now);
    assert.equal(getElement('balance-value').textContent, '1,013.40');
    assert.match(getElement('round-status').textContent, /Auto-collected at 2\.00×/);

    getElement('auto-cashout').checked = false;
    now = 6000;
    action.dispatch('click');
    now = 11000;
    flushFrame(now);
    assert.equal(getElement('balance-value').textContent, '1,003.40');
    assert.match(getElement('round-status').textContent, /Crashed at 1\.98×/);
    assert.equal(getElement('rounds-value').textContent, '3');
    assert.equal(getElement('record-value').textContent, '2 / 1');
    assert.equal(getElement('round-history').children.length, 3);

    getElement('reset-demo').dispatch('click');
    assert.equal(getElement('balance-value').textContent, '1,000.00');
    assert.equal(getElement('rounds-value').textContent, '0');
    assert.equal(getElement('round-history').children.length, 1);
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
