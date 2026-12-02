in vec3 aPosition;
in vec2 aTexcoord;

out vec2 vTexcoord;

void main() {
    gl_Position = vec4(aPosition, 1.0);
    vTexcoord = aTexcoord;
}