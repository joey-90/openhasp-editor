// A very small template renderer: {{path}}, <sc-for list as>, <sc-if value>, onX handlers, keyed patching.
(function () {
  const SVG = 'http://www.w3.org/2000/svg', HOLE = /\{\{\s*([\w.$]+)\s*\}\}/g;
  let ids = 0;
  const get = (scope, path) => {
    if (path === 'true') return true;
    if (path === 'false') return false;
    let v = scope;
    for (const k of path.split('.')) { if (v == null) return undefined; v = v[k]; }
    return v;
  };
  const value = (src) => {
    const one = /^\{\{\s*([\w.$]+)\s*\}\}$/.exec(src);
    if (one) return (s) => get(s, one[1]);
    if (!src.includes('{{')) return () => src;
    const parts = src.split(HOLE);
    return (s) => parts.map((p, i) => (i % 2 ? get(s, p) ?? '' : p)).join('');
  };
  function compile(node) {
    const id = ++ids;
    if (node.nodeType === 3) return node.data.trim() || !node.data.includes('\n') ? { id, text: value(node.data) } : null;
    if (node.nodeType !== 1) return null;
    const tag = node.localName, kids = [...node.childNodes].map(compile).filter(Boolean);
    if (tag === 'sc-for') return { id, each: value(node.getAttribute('list')), as: node.getAttribute('as'), kids };
    if (tag === 'sc-if') return { id, when: value(node.getAttribute('value')), kids };
    const attrs = [], events = [];
    for (const a of node.attributes) {
      if (/^on/.test(a.name)) events.push([a.name === 'onchange' ? 'input' : a.name.slice(2), value(a.value)]);
      else attrs.push([a.name, value(a.value)]);
    }
    return { id, tag, svg: node.namespaceURI === SVG, attrs, events, kids };
  }
  function expand(list, scope, path, out) {
    for (const n of list) {
      const key = path + n.id;
      if (n.text) out.push({ key, text: String(n.text(scope) ?? '') });
      else if (n.each) (n.each(scope) || []).forEach((item, i) => expand(n.kids, { ...scope, [n.as]: item }, key + ':' + i + '/', out));
      else if (n.when) { if (n.when(scope)) expand(n.kids, scope, path, out); }
      else out.push({ key, n, scope, path });
    }
    return out;
  }
  function patch(parent, list) {
    const old = parent.__kids || new Map(), next = new Map();
    let at = parent.firstChild;
    for (const v of list) {
      let el = old.get(v.key);
      if (!el) {
        el = v.n ? (v.n.svg ? document.createElementNS(SVG, v.n.tag) : document.createElement(v.n.tag)) : document.createTextNode('');
        if (v.n) { el.__on = {}; for (const [name] of v.n.events) el.addEventListener(name, (e) => el.__on[name] && el.__on[name](e)); }
      }
      old.delete(v.key); next.set(v.key, el);
      if (el === at) at = at.nextSibling; else parent.insertBefore(el, at);
      if (!v.n) { if (el.data !== v.text) el.data = v.text; continue; }
      for (const [name, f] of v.n.events) el.__on[name] = f(v.scope);
      for (const [name, f] of v.n.attrs) {
        const x = f(v.scope);
        if (name === 'value' && 'value' in el) { const t = String(x ?? ''); if (el.value !== t) el.value = t; continue; }
        if (name === 'disabled' || name === 'readonly' || name === 'checked') { const p = name === 'readonly' ? 'readOnly' : name; if (el[p] !== !!x) el[p] = !!x; continue; }
        const t = x === undefined || x === null ? null : String(x);
        if (el.getAttribute(name) !== t) t === null ? el.removeAttribute(name) : el.setAttribute(name, t);
      }
      patch(el, expand(v.n.kids, v.scope, v.path, []));
    }
    for (const el of old.values()) el.remove();
    parent.__kids = next;
  }
  window.DCLogic = class { constructor() { this.state = {}; } setState(p) { Object.assign(this.state, typeof p === 'function' ? p(this.state) : p); this.refresh && this.refresh(); } };
  window.mount = (template, root, app) => {
    const tree = [...template.content.childNodes].map(compile).filter(Boolean);
    let due = false;
    const draw = () => { due = false; patch(root, expand(tree, app.renderVals(), '', [])); };
    app.refresh = () => { if (!due) { due = true; queueMicrotask(draw); } };
    draw();
  };
})();
