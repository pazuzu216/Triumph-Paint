import {defineConfig} from "vite";
export default defineConfig({
 base:"./",worker:{format:"es"},build:{outDir:"dist",assetsDir:""},
 css:{preprocessorOptions:{scss:{silenceDeprecations:["import","global-builtin","color-functions"]}}}
});
