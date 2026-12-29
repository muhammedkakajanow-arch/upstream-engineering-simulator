// The transcoder of the compressed pictures writes parts of its own program at run time and has the browser
// compile them. A page with a strict security policy forbids that, and then no surface picture would appear.
// The build replaces these two places by ordinary functions that do the same (vite.config.js, ROADMAP 1h.9d).
// Both run inside of the transcoder.
/** Calls the transcoder. argTypes = [result, this, ...arguments] with the converters of each value. */
function invoker(argTypes, isMethod, invoke, target, returns, stack, runDestructors, fail, name) {
  const wanted = argTypes.length - 2;
  return function (...args) {
    if (args.length !== wanted) fail(`function ${name} called with ${args.length} arguments, expected ${wanted}`);
    const clean = [], own = isMethod ? argTypes[1].toWireType(clean, this) : undefined;
    const wired = args.map((a, i) => argTypes[i + 2].toWireType(clean, a));
    const rv = isMethod ? invoke(target, own, ...wired) : invoke(target, ...wired);
    if (stack) runDestructors(clean);
    else {
      if (isMethod && argTypes[1].destructorFunction !== null) argTypes[1].destructorFunction(own);
      wired.forEach((w, i) => { if (argTypes[i + 2].destructorFunction !== null) argTypes[i + 2].destructorFunction(w); });
    }
    return returns ? argTypes[0].fromWireType(rv) : undefined;
  };
}

/** Lets the transcoder call a function of the browser, such as `new Uint8Array(…)`; kind 1 is a call with `new`. */
function caller(types, retType, kind, giveBack) {
  return (obj, func, destructorsRef, args) => {
    let at = args;
    const values = types.map((t) => { const v = t.readValueFromPointer(at); at += t.argPackAdvance; return v; });
    const rv = kind === 1 ? new func(...values) : kind === 0 ? func.call(obj, ...values) : func.call(...values);
    return retType.isVoid ? undefined : giveBack(retType, destructorsRef, rv);
  };
}

const PLACES = [
  ['newFunc(Function,args)(...closureArgs)', `(${invoker})(argTypes,isClassMethodFunc,cppInvokerFunc,cppTargetFunc,returns,needsDestructorStack,runDestructors,throwBindingError,humanName)`],
  ['newFunc(Function,params)(...args)', `(${caller})(types,retType,kind,emval_returnValue)`],
];

export function plainInvokers(code) {
  for (const [from, to] of PLACES) {
    if (code.split(from).length !== 2) throw new Error('basis_transcoder.js has changed: look at tools/basis_plain.mjs again');
    code = code.replace(from, () => to);
  }
  return code;
}
