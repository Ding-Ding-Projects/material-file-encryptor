// Stands in for Node's file system module when a shared engine is bundled for the browser. The type generator's
// package references it only for reading files from disk, which the browser build never does.
export default {};
