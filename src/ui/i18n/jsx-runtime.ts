import { jsx as make, jsxs as many } from "react/jsx-runtime";
import { displayProps } from "../locale.ts";
export { Fragment } from "react/jsx-runtime";
export const jsx: typeof make = (type, props, key) => make(type, displayProps(type, props), key);
export const jsxs: typeof many = (type, props, key) => many(type, displayProps(type, props), key);
