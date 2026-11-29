/** Lazy, snapshot-local option projection. Only the opened category is quoted. */
export function lazyStudioChoices<T>(create:()=>readonly T[]):Iterable<T>{
 let cached:readonly T[]|undefined;
 return {[Symbol.iterator](){return (cached??=create())[Symbol.iterator]();}};
}
