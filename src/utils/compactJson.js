// The API sends every repeated object once (see lib/compactJson.ts in the backend); this puts the payload
// back into its normal shape. Anything that isn't in that format is returned untouched.
export const expandCompact = (payload) => {
  if (!payload || payload.$compact !== 1) return payload;
  const { t: table, v: root } = payload;
  const done = new Array(table.length);

  const expand = (value) => {
    if (!value || typeof value !== 'object') return value;
    if (Array.isArray(value)) {
      for (let index = 0; index < value.length; index += 1) value[index] = expand(value[index]);
      return value;
    }
    if (typeof value.$r === 'number') {
      const id = value.$r;
      if (done[id] === undefined) {
        done[id] = expand(table[id]);
        return done[id];
      }
      // Lists get their own copy so sorting one never reorders another.
      return Array.isArray(done[id]) ? done[id].slice() : done[id];
    }
    for (const key of Object.keys(value)) value[key] = expand(value[key]);
    return value;
  };

  return expand(root);
};

export const parseApiJson = (text) => expandCompact(JSON.parse(text));
