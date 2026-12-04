import { jsxDEV as make } from "react/jsx-dev-runtime";
import { displayProps } from "../locale.ts";
export { Fragment } from "react/jsx-dev-runtime";
export const jsxDEV: typeof make = (type, props, ...rest) => make(type, displayProps(type, props), ...rest);
