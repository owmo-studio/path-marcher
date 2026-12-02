float dot2(in vec3 v) { return dot(v, v); }
float lenSQ(vec2 v) { return v.x * v.x + v.y * v.y; }
float lenSQ(vec3 v) { return v.x * v.x + v.y * v.y + v.z * v.z; }
float vmax(vec2 v) { return max(v.x, v.y); }
float vmax(vec3 v) { return max(max(v.x, v.y), v.z); }
float vmax(vec4 v) { return max(max(v.x, v.y), max(v.z, v.w)); }
float vmin(vec2 v) { return min(v.x, v.y); }
float vmin(vec3 v) { return min(min(v.x, v.y), v.z); }
float vmin(vec4 v) { return min(min(v.x, v.y), min(v.z, v.w)); }
float luma(vec3 color) { return dot(color, vec3(0.299, 0.587, 0.114)); }
float pow2(float x) { return x * x; }