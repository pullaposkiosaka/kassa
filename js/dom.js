// 画面の部品を作る小さな道具。
// 文字は必ず textContent で入れる（シートから来た商品名をそのままHTMLとして扱わないため）。

/**
 * h('button', { class: 'tile', 'data-id': 'korva', onclick: fn }, [子, 子, '文字'])
 */
export function h(tag, props = {}, children = []) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === false || value == null) continue;
    if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2), value);
    } else if (value === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, value);
    }
  }
  for (const child of [].concat(children)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}
