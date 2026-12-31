import { mount } from "svelte";

import App from "./App.svelte";

const target = document.querySelector("#app");
if (!(target instanceof HTMLElement)) throw new TypeError("missing #app");
mount(App, { target });
