/**
 * @typedef {object} Scroll3dPostProcessor
 * @property {BokehPass} bokeh
 * @property {ShaderPass} tiltShift
 * @property {EffectComposer} composer
 * @property {RenderPass} render
 * @property {FilmPass} film
 */

import { guid, removeFromArray, hexToRGB, rgbToHex, hash, randomIntFromInterval, distBetweenPoints } from "common-helpers";
import { handleInput } from "input-helper";
import GPH from "gamepadhelper";

import { VPPLoader } from "vpploader";
//import { VPPLoader } from "./vpploaderdev.js";

import { renderPPP } from "ppp-tools";

import { BMLoader } from "bmloader";
//import { BMLoader } from "./bmloaderdev.js";

import {
    MeshPhongMaterial,
    AdditiveBlending,
    AmbientLight,
    BackSide,
    Box3,
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    ClampToEdgeWrapping,
    Clock,
    Color,
    ColorManagement,
    DynamicDrawUsage,
    CircleGeometry,
    DataTexture,
    DoubleSide,
    DirectionalLight,
    Euler,
    Float32BufferAttribute,
    FogExp2,
    Frustum,
    GridHelper,
    Group,
    HemisphereLight,
    InstancedMesh,
    LinearFilter,
    Line,
    LineBasicMaterial,
    MathUtils,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshLambertMaterial,
    MeshStandardMaterial,
    NearestFilter,
    NormalBlending,
    Object3D,
    PerspectiveCamera,
    PlaneGeometry,
    Points,
    PointLight,
    Quaternion,
    Raycaster,
    RepeatWrapping,
    RingGeometry,
    Scene,
    ShaderMaterial,
    Shape,
    Sprite,
    SpriteMaterial,
    SRGBColorSpace,
    Sphere,
    SphereGeometry,
    Texture,
    TextureLoader,
    Vector2,
    Vector3,
    WebGLRenderer,
    LinearMipmapLinearFilter,
    OrthographicCamera
} from "three";

import { XRControllerModelFactory } from "three/addons/webxr/XRControllerModelFactory.js";
import { Refractor } from "three/examples/jsm/objects/Refractor.js";
import { WaterRefractionShader } from "three/addons/shaders/WaterRefractionShader.js";
import { AnaglyphEffect } from "three/addons/effects/AnaglyphEffect.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { FilmPass } from "three/examples/jsm/postprocessing/FilmPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutlinePass } from "three/examples/jsm/postprocessing/OutlinePass.js";
import { GammaCorrectionShader } from "three/addons/shaders/GammaCorrectionShader.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { objectGroup } from "three/src/nodes/core/UniformGroupNode.js";

// The liquid system. Water is drawn as a lit, time-animated material on its own mesh
// per chunk rather than as a camera-anchored plane -- see the module's header for why,
// and for what it deliberately does not do.
import {
    LIQUID_DEFAULTS,
    SHORE_ATTRIBUTE,
    SHORE_EDGE_OFFSETS,
    createLiquidMaterial,
    measureNormalMapBias,
    normalizeLiquidType,
    sunIntensityFor,
    updateLiquidUniforms
} from "./water.js";




export const DEF_PHI = 75;
export const DEF_THETA = 50;
export const DEF_RADIUS = 50;

export const CAMERA_MODES = {
    LOCKED: 0,
    PAN: 1,
    ROTATE: 2
};

const MASK_ROTS = {
    top: -Math.PI / 2,
    bottom: Math.PI / 2,
    left: Math.PI,
    right: 0
};

const USE_COLORSPACE = SRGBColorSpace;

const DEF_CAMZ_OFFSET = 1.3;
const TARGET_FPS = 60;
const TARGET_DELTA = 1000 / TARGET_FPS;
const GAMEPAD_POLL_INTERVAL = Math.round(1000 / 30);
const SUN_INTENSITY = 4.25;
const π = Math.PI;
const ONE_POINT_FIVE_π = π * 1.5;
const THREESISXY_PI =  π / 360;
const ONE_EIGHTY_π = π / 180;
const ONE_EIGHTY_π_REV = 180 / π;
const tempMatrix = new Matrix4();
const TEXTURE_LOADER = new TextureLoader();
const DEF_FOG_DENSITY = 0.0075;
const DEF_WATER_OPACITY = 0.75;
// The colour the "simple" chunk-water material falls back to when the tiles it is built
// from name a texture rather than a colour. See `parseTileColor`.
const DEF_SIMPLE_WATER_COLOR = "#03A9F4";
// number of box-blur passes applied to the fog-of-war alpha channel for soft edges
const FOG_BLUR_PASSES = 1;
const MAX_MOUSE_MOVE = 5;
const MIN_ZOOM = 2;
const MAX_ZOOM = 300;
const MIN_PHI = 0;
const MAX_PHI = 180;

const DEF_APERTURE_RATIO = 1.25;

// Multisample count for the post-processor's render targets when the engine's
// `antialias` option is on. Four is the usual quality/price point; the setting is
// off by default and the host's UI is expected to say that it costs performance.
const ANTIALIAS_SAMPLES = 4;

const UV_TEXT_MIN = 0.01;
const UV_TEXT_MAX = 0.99;

//const UV_TEXT_MIN = 0.02;
//const UV_TEXT_MAX = 0.98;

//const UV_TEXT_MIN = 0;
//const UV_TEXT_MAX = 1;


const EDGE_SCROLLING_BUFFER = 10;
const EDGE_SCROLLING_SPEED = 8;
const DEF_SIZE_OUT_MULTIPLIER = 0.25;

const DEF_INSTANCE_COUNT = 250000;
const WORLD_HEIGHT = 128;
const SNOW_RANGE = 60;
const FINE_PIXEL_STEP = 1;
const PIXEL_STEP  = 10;
const LINE_HEIGHT = 40;
const PAGE_HEIGHT = 800;
const TEXTURE_SIZE = 16;
const SMALL_DEPRESS_AMT = 0.98;
const TEXTURE_SIZE_MULTIPLIER = 1.0;
const TEXTURE_FACES = [
    { // left
        uvRow: 0,
        dir: [ -1,  0,  0, ],
        corners: [
            { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
        ],
        altcorners: [
            { pos: [ 0, 0.9, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 0, 0.9, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
        ],
        smdepress: [
            { pos: [ 0, SMALL_DEPRESS_AMT, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 0, SMALL_DEPRESS_AMT, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
        ],
        slopes: {
            N: [
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], }
            ],
            E: [
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ],
            W: [
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ],
            S: [
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ]
        }
    },
    { // right
        uvRow: 0,
        dir: [  1,  0,  0, ],
        corners: [
            { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
        ],
        altcorners: [
            { pos: [ 1, 0.9, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 1, 0.9, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
        ],
        smdepress: [
            { pos: [ 1, SMALL_DEPRESS_AMT, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 1, SMALL_DEPRESS_AMT, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
        ],
        slopes: {
            N: [
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ],
            E: [
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ],
            W: [
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ],
            S: [
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] }
            ]
        }
    },
    { // bottom
        uvRow: 1,
        dir: [  0, -1,  0, ],
        corners: [
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] }
        ],
        altcorners: [
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] }
        ],
        smdepress: [
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] }
        ],
        slopes: {
            N: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            E: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            W: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            S: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NE: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NW: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SW: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SE: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NWI: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NEI: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SEI: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SWI: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ]
        }
    },
    { // top
        uvRow: 2,
        dir: [  0,  1,  0, ],
        corners: [
            { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }/*
            { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
            { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
             */
        ],
        altcorners: [
            { pos: [ 0, 0.9, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 1, 0.9, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 0, 0.9, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 1, 0.9, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        smdepress: [
            { pos: [ 0, SMALL_DEPRESS_AMT, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 1, SMALL_DEPRESS_AMT, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 0, SMALL_DEPRESS_AMT, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 1, SMALL_DEPRESS_AMT, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        slopes: {
            N: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            E: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NW: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            W: [
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            S: [
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NE: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SW: [
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SE: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NWI: [
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            NEI: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SEI: [
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ],
            SWI: [
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] }
            ]
        }
    },
    { // back
        uvRow: 0,
        dir: [  0,  0, -1, ],
        corners: [
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 0, 0, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
            { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        altcorners: [
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 0, 0, 0 ], uv: [ 1, UV_TEXT_MIN ] },
            { pos: [ 1, 0.9, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 0, 0.9, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        smdepress: [
            { pos: [ 1, 0, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
            { pos: [ 0, 0, 0 ], uv: [ 1, UV_TEXT_MIN ] },
            { pos: [ 1, SMALL_DEPRESS_AMT, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
            { pos: [ 0, SMALL_DEPRESS_AMT, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        slopes: {
            N: [
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ],
            E: [
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 1, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ],
            W: [
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] }, // might remove/alter this
                { pos: [ 0, 2, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ],
            S: [
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ] },
                { pos: [ 1, 1, 0 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ] },
                { pos: [ 0, 1, 0 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ]
        }
    },
    { // front
        uvRow: 0,
        dir: [  0,  0,  1, ],
        corners: [
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
            { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        altcorners: [
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
            { pos: [ 0, 0.9, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 1, 0.9, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        smdepress: [
            { pos: [ 0, 0, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
            { pos: [ 1, 0, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
            { pos: [ 0, SMALL_DEPRESS_AMT, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
            { pos: [ 1, SMALL_DEPRESS_AMT, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
        ],
        slopes: {
            N: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ],
            E: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ],
            W: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] } // might remove/alter this
            ],
            S: [
                { pos: [ 0, 1, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MIN ], },
                { pos: [ 1, 1, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MIN ], },
                { pos: [ 0, 2, 1 ], uv: [ UV_TEXT_MIN, UV_TEXT_MAX ], },
                { pos: [ 1, 2, 1 ], uv: [ UV_TEXT_MAX, UV_TEXT_MAX ] }
            ]
        }
    },
];

const PARTICLE_VERTEX_SHADER = `
    uniform float pointMultiplier;
    attribute float size;
    attribute float angle;
    attribute vec4 colour;
    varying vec4 vColour;
    varying vec2 vAngle;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = size * pointMultiplier / gl_Position.w;
      vAngle = vec2(cos(angle), sin(angle));
      vColour = colour;
    }`;

const PARTICLE_FRAGMENT_SHADER = `
    uniform sampler2D diffuseTexture;
    varying vec4 vColour;
    varying vec2 vAngle;
    void main() {
      vec2 coords = (gl_PointCoord - 0.5) * mat2(vAngle.x, vAngle.y, -vAngle.y, vAngle.x) + 0.5;
      gl_FragColor = texture2D(diffuseTexture, coords) * vColour;
    }`;

// Enhanced Water Shader - Realistic with optional texture support
const EnhancedWaterShader = {
    uniforms: {
        'time': { value: 0.0 },
        'deepColor': { value: new Color(0.0, 0.2, 0.5) },
        'shallowColor': { value: new Color(0.3, 0.8, 1.0) },
        'foamColor': { value: new Color(0.9, 0.95, 1.0) },
        'waveSpeed': { value: 0.5 },
        'waveScale': { value: 2.0 },
        'normalScale': { value: 1.0 },
        'opacity': { value: 0.85 },
        'depthFade': { value: 3.0 },
        'reflectionStrength': { value: 0.6 },
        'refractionStrength': { value: 0.3 },
        'waterTexture': { value: null },
        'hasTexture': { value: 0.0 },
        'textureScale': { value: 8.0 },
        'cameraPosCustom': { value: new Vector3() },
        'worldOffset': { value: new Vector3() }
    },
    vertexShader: `
        precision highp float;
        
        uniform float time;
        uniform float waveScale;
        uniform float waveSpeed;
        uniform vec3 worldOffset;
        
        varying vec2 vUv;
        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;
        varying vec3 vViewPosition;
        varying float vDepth;
        varying vec2 vWorldUV;
        
        // Simplified wave displacement using world coordinates
        float wave(vec2 pos, float amplitude, float frequency, float phase) {
            return amplitude * sin(dot(pos, vec2(cos(phase), sin(phase))) * frequency + time * waveSpeed);
        }
        
        void main() {
            vUv = uv;
            
            // Calculate world position first to get world-space UV
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            // worldPosition.xz already includes the plane's position in world space
            vec2 worldPosXZ = worldPosition.xz;
            vWorldUV = worldPosXZ;
            
            // Calculate wave displacement using world coordinates
            vec3 pos = position;
            float displacement = 0.0;
            
            // Multiple wave layers for realistic water movement - using world coordinates
            displacement += wave(worldPosXZ, 0.15, waveScale * 0.8, 0.0);
            displacement += wave(worldPosXZ, 0.1, waveScale * 1.3, 1.2);
            displacement += wave(worldPosXZ, 0.05, waveScale * 2.1, 2.4);
            
            pos.y += displacement;
            
            worldPosition = modelMatrix * vec4(pos, 1.0);
            vWorldPosition = worldPosition.xyz;
            vDepth = worldPosition.y;
            
            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            vViewPosition = -mvPosition.xyz;
            gl_Position = projectionMatrix * mvPosition;
            
            // Calculate normal for lighting using world coordinates
            float offset = 0.1;
            float left = wave((worldPosXZ - vec2(offset, 0.0)), 0.15, waveScale * 0.8, 0.0);
            float right = wave((worldPosXZ + vec2(offset, 0.0)), 0.15, waveScale * 0.8, 0.0);
            float front = wave((worldPosXZ - vec2(0.0, offset)), 0.15, waveScale * 0.8, 0.0);
            float back = wave((worldPosXZ + vec2(0.0, offset)), 0.15, waveScale * 0.8, 0.0);
            
            vec3 normal = normalize(vec3(left - right, 2.0 * offset, front - back));
            vWorldNormal = normalMatrix * normal;
        }
    `,
    fragmentShader: `
        precision highp float;
        
        uniform float time;
        uniform vec3 deepColor;
        uniform vec3 shallowColor;
        uniform vec3 foamColor;
        uniform float waveSpeed;
        uniform float waveScale;
        uniform float normalScale;
        uniform float opacity;
        uniform float depthFade;
        uniform float reflectionStrength;
        uniform float refractionStrength;
        uniform sampler2D waterTexture;
        uniform float hasTexture;
        uniform float textureScale;
        uniform vec3 cameraPosCustom;
        
        varying vec2 vUv;
        varying vec3 vWorldPosition;
        varying vec3 vWorldNormal;
        varying vec3 vViewPosition;
        varying float vDepth;
        varying vec2 vWorldUV;
        
        // Simplified noise function
        float noise(vec2 p) {
            return sin(p.x * 10.0) * sin(p.y * 10.0) * 0.1 + 
                   sin(p.x * 20.0) * sin(p.y * 20.0) * 0.05 +
                   sin(p.x * 5.0) * sin(p.y * 5.0) * 0.2;
        }
        
        void main() {
            // Use world UV coordinates for texture animation
            // vWorldUV is in engine's doubled world space (everything * 2)
            // Scale appropriately: divide by 2 for engine coords, multiply by textureScale for tiling
            vec2 worldTexCoord = vWorldUV * textureScale * 0.01;
            vec2 animUV1 = worldTexCoord + time * waveSpeed * 0.03;
            vec2 animUV2 = worldTexCoord * 1.2 - time * waveSpeed * 0.02;
            
            vec3 normal = normalize(vWorldNormal);
            vec3 viewDir = normalize(cameraPosCustom - vWorldPosition);
            
            // Enhanced wave patterns using simplified noise
            float noise1 = noise(animUV1 * 2.0) * 0.5 + 0.5;
            float noise2 = noise(animUV2 * 3.0) * 0.5 + 0.5;
            float wavePattern = (noise1 + noise2) * 0.5;
            
            vec3 baseColor = deepColor;
            
            // Use texture if provided
            if (hasTexture > 0.5) {
                vec2 distortedUV1 = animUV1 + normal.xz * 0.02;
                vec2 distortedUV2 = animUV2 + normal.xz * 0.015;
                
                vec3 texture1 = texture2D(waterTexture, distortedUV1).rgb;
                vec3 texture2 = texture2D(waterTexture, distortedUV2).rgb;
                
                // Blend textures for more dynamic look
                vec3 blendedTexture = mix(texture1, texture2, 0.5);
                baseColor = mix(deepColor, shallowColor, blendedTexture.r);
                
                // Use texture for additional wave detail
                wavePattern += (blendedTexture.g - 0.5) * 0.3;
            } else {
                // Procedural color mixing when no texture
                float depthFactor = clamp(abs(vDepth) / depthFade, 0.0, 1.0);
                baseColor = mix(shallowColor, deepColor, depthFactor);
            }
            
            // Fresnel effect for realistic reflection/refraction
            float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.0);
            
            // Foam effects on wave peaks
            float foam = smoothstep(0.7, 1.0, wavePattern) * smoothstep(0.0, 0.2, fresnel);
            vec3 finalColor = mix(baseColor, foamColor, foam * 0.8);
            
            // Add subtle reflection tint
            finalColor += vec3(0.1, 0.2, 0.3) * fresnel * reflectionStrength;
            
            // Dynamic opacity based on view angle and depth
            float viewOpacity = mix(0.7, 1.0, fresnel);
            float depthOpacity = smoothstep(0.0, 2.0, abs(vDepth));
            float finalOpacity = opacity * viewOpacity * depthOpacity;
            
            gl_FragColor = vec4(finalColor, finalOpacity);
        }
    `
};

// Tilt-shift shader for Link's Awakening style effect
const TiltShiftShader = {
    uniforms: {
        'tDiffuse': { value: null },
        'focusHeight': { value: 0.5 },      // Center of focus (0.0 to 1.0)
        'focusWidth': { value: 0.2 },       // Width of focused area (0.0 to 1.0)  
        'blurAmount': { value: 5.0 },       // Blur strength
        'resolution': { value: new Vector2(1024, 512) }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float focusHeight;
        uniform float focusWidth;
        uniform float blurAmount;
        uniform vec2 resolution;
        varying vec2 vUv;

        void main() {
            vec4 color = vec4(0.0);
            
            // Calculate distance from focus center
            float distFromCenter = abs(vUv.y - focusHeight);
            
            // Create smooth falloff from focus area
            float blurFactor = smoothstep(focusWidth * 0.5, focusWidth * 0.5 + 0.2, distFromCenter);
            
            if (blurFactor > 0.0) {
                // Apply blur
                vec2 texelSize = 1.0 / resolution;
                float blur = blurFactor * blurAmount;
                
                // Simple box blur
                for (int x = -2; x <= 2; x++) {
                    for (int y = -2; y <= 2; y++) {
                        vec2 offset = vec2(float(x), float(y)) * texelSize * blur;
                        color += texture2D(tDiffuse, vUv + offset);
                    }
                }
                color /= 25.0; // Normalize (5x5 kernel)
            } else {
                // No blur - sharp focus
                color = texture2D(tDiffuse, vUv);
            }
            
            gl_FragColor = color;
        }`
};

const AXIS_DEADZONE = 0.25;

let tileTextures = {};
// tile texture id -> Promise of its image, while the load is in flight
let tileImageLoads = new Map();

let commonMaterials = {};
let scrollInstances = {};
let commonSpriteGeos = {};
let commonRadialTextures = {};
let commonSpriteTextures = {};
let commonParticleTextures = {};
let commonCircleGeos = {};
let commonPPPTextures = {};
let commonCubeGeos = {};
let vppLightsRef = {};
let vppEmittersRef = {};
let commonMatTx = {};

let globalParticleRecycling = [];

let curAtlasIndex = 0;
let textureAtlas = {};
let curAtlasTexture = null;
let curAtlasRoughnessTexture = null;
let curAtlasMetalnessTexture = null;
let curAtlasMaterial = null;
let curAtlasWaterMaterial = null;
let globalSunGeo = null;
let globalPlaneGeo = null;
let globalClock = null;

// while true, getTextureIndex() defers the (expensive) full atlas rebuild instead of
// doing one per new texture entry - see addChunk()
let atlasBatchingActive = false;
let atlasRebuildPending = false;

// resolves once the atlas material built by the most recent resetAtlasTexture() call has
// fully decoded on the GPU - chunk swaps wait on this so the old chunk is never removed
// before the new one is actually ready to render, avoiding any visible gap or overlap
let curAtlasReadyPromise = Promise.resolve();

let chkHoverVec = null;
let chkHoverVexAlt = null;

let controllerModelFactory = null;

let blockVPPMeshIds = {};
let splineRetentions = {};

let sphereHandGeo = null;

let cavasTextureAtlas = {};

let useTextureSize = TEXTURE_SIZE;

let useSimplifiedAtlas = false;
let globalToyModeEnabled = false;

let chunkCanvases = {};

let gphInit = false;
let windowFocused = true;

let genTexCanvas = document.createElement("canvas");
let genTexContext = genTexCanvas.getContext("2d");

const vppLoader = new VPPLoader();
const bmLoader = new BMLoader();

window.addEventListener("resize", onResize);
document.addEventListener("visibilitychange", onVisibilityChange);

export function getInstance(holder, options) {

    let singleGamepadMode = true;

    if(options.singleGamepadMode !== undefined) {
        singleGamepadMode = options.singleGamepadMode;
    }

    if(!gphInit) {
        GPH.register({
            adl: options.adl || window.adl || null,
            down: onPadDown,
            up: onPadUp,
            velocity: onPadVelocity,
            onDisconnect: onPadDisconnect,
            singleOnly: singleGamepadMode
        });

        GPH.setManualPolling(true);

        gphInit = true;

        setInterval(pollGamepads, GAMEPAD_POLL_INTERVAL);
    }

    if(!options) {
        options = {};
    }

    const engine = new Scroll3dEngine(holder, options);
    scrollInstances[engine.id] = engine;
    return engine;
}

export function getAllInstances() {
    return scrollInstances;
}

// the renderer uses this single loader instance for every in world model, so
// engine settings must be applied to it and not to a private instance
export function getVPPLoader() {
    return vppLoader;
}

export function setUseSimplifiedAtlas(use) {
    useSimplifiedAtlas = use;
}

export function getOffset(el) {
    el = el.getBoundingClientRect();

    return {
        left: el.left + window.scrollX,
        top: el.top + window.scrollY,
        width: el.width,
        height: el.height
    };
}

export function forceResize() {
    onResize();
}

export function setTextureSize(size) {
    useTextureSize = size;

    curAtlasIndex = 0;
    textureAtlas = {};
    curAtlasTexture = null;
    curAtlasRoughnessTexture = null;
    curAtlasMetalnessTexture = null;

    resetAtlasTexture();
}

// Add mobile-optimized texture size setting
export function setMobileOptimizedTextures() {
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (isMobile) {
        setTextureSize(8); // Smaller textures for mobile
        setUseSimplifiedAtlas(true);
    }
}

function onResize() {
    for(let instanceId in scrollInstances) {
        setInstanceSize(scrollInstances[instanceId]);
    }
}

/**
 * Class representing a Scroll3d Engine instance.
 */
export class Scroll3dEngine {

    constructor(holder, options) {
        this.id = guid();
        this.holder = holder;

        this.canvas = options.canvas || null;
        this.touchOverlay = null;

        this.orientationHolder = null;
        this.orientationCamera = null;
        this.orientationCube = null;
        this.orientationScene = null;
        this.orientationRenderer = null;

        this.cameraVector = new Vector3();

        this.currentVRVector = new Vector3();
        this.currentVRCamRads = 0;

        this.touchPadMode = options.touchPadMode || false;
        this.virtPad = null;
        this.touchPadButtons = null;
        this.virtPadLeft = true;
        this.virtPadRight = true;

        this.fineScrolling = false;

        this.sceneScale = 1;

        // VPP instance processing optimization properties
        this.maxVPPInstancesPerFrame = 3; // Process max 3 VPP instances per frame
        this.vppProcessingBudget = 8; // Max milliseconds per frame for VPP processing

        this.minZoom = MIN_ZOOM;
        this.maxZoom = MAX_ZOOM;

        this.minPhi = MIN_PHI;
        this.maxPhi = MAX_PHI;

        this.lastRAF = null;
        this.curDelta = 1;
        this.curFPS = TARGET_FPS;
        this.lastFPS = [TARGET_FPS];

        this.postprocessorEnabled = true;

        this.sunSphere = null;
        this.chunkMode = options.chunkMode || "legacy";
        this.chunkWaterMode = options.chunkWaterMode || null;

        this.useVRControllerGrips = options.useVRControllerGrips || true;

        this.enhancedShadowQuality = options.enhancedShadowQuality !== false; // Default to true
        this.shadowMapSize = options.shadowMapSize || 2048; // Default high resolution
        this.useTerrainShadowBias = options.useTerrainShadowBias !== false; // Default to true for terrain seams
        this.usePerMaterialShadowBias = options.usePerMaterialShadowBias !== false; // Per-material bias for chunks

        this.dynamicLighting = true;
        this.useVPPFakeLights = false;
        this.autoToggleVPPLightsWithSun = false;
        this.autoVPPLightsAreOn = true;
        this.nightOnlyObjectLightsAreOn = true;

        this.sizeOutMultiplier = DEF_SIZE_OUT_MULTIPLIER;

        this.focusMod = 0;
        this.apertureRatio = DEF_APERTURE_RATIO;
        this.radius = DEF_RADIUS;
        this.phi = DEF_PHI; // "up and down" sphere position of camera
        this.theta = DEF_THETA; 
        this.poleOffset = 0;
        this.xr = options.xr || false;
        this.cameraScale = 1;

        this.centerPosition = {
            x: 0,
            y: 0,
            z: 0
        };

        this.centerObject = null;
        this.cameraTarget = null;
        this.lerpSpeed = 0.075;

        this.sunYoffset = 60;
        this.sunAngle = 45;
        this.hemiBrightness = 0;
        this.noAutoBrightness = false;
        this.sunColor = "#ffffff";
        this.showSun = false;
        this.skyBottomColor = "#E1F5FE";
        this.skyTopColor = "#FFFDE7";
        this.fogDensity = DEF_FOG_DENSITY;
        this.lightsActive = true;
        this.noSky = false;

        this.zoomLocked = false;

        this.edgeScrolling = false;
        this.edgeScrollDir = null;

        this.defaultWaterOpacity = DEF_WATER_OPACITY;
        this.defaultWaterColor = options.defaultWaterColor || DEF_SIMPLE_WATER_COLOR;

        this.vrCamHolder = null;

        this.starTexture = options.starTexture || null;

        this.vrController1 = null;
        this.vrController0 = null;

        this.pointersDown = 0;
        this.allPointers = {};
        this.primaryPointer = null;
        this.lastPinchDistance = 0;
        this.removeRetryObjects = [];

        this.shouldRender = false;
        this.cameraMode = CAMERA_MODES.PAN;
        this.rotationLock = false;

        this.smokeParticleAsset = null;

        this.explosionParticleGroup = null;

        this.contextLost = false;
        this.renderer = null;

        this.camera = null;
        this.orthoCamera = null;
        this.activeCamera = null;

        this.scene = null;
        this.raycaster = null;
        this.mouse = null;
        this.grid = null;
        this.plane = null;
        this.ambientLight = null;
        this.directionalLight = null;
        this.skydome = null;
        this.stardome = null;
        this.hemisphereLight = null;
        this.waterGeometry = null;
        this.waterPlane = null;
        this.waterPosition = 0.6;

        // Liquid surfaces. `liquidTypes` is the definitions the host app supplied,
        // `liquidMaterials` is one ShaderMaterial per definition, shared by every chunk
        // that draws it -- so a scene with fifty water chunks still has one material and
        // one uniform update per frame. Built lazily by getLiquidMaterial().
        this.liquidTypes = new Map();
        this.liquidMaterials = new Map();
        this.lineMaterials = new Map();

        this.lastNight = true;

        this.custCastOrigin = new Vector3();
        this.custCastDirection = new Vector3(0, -1, 0);
        this.upCastDirection = new Vector3(0, 1, 0);

        this.vppInstances = {};
        
        // Initialize VPP optimization managers
        this.vppInstanceManager = null; // Will be initialized when vppLoader is ready
        this.vppBatcher = null;
        this.vppModelCache = new Map(); // Cache for VPP model geometries

        this.vrSession = null;
        this.classicADown = false;

        this.curAutoCircleObjects = [];

        this.particleSystems = {};
        this.chunks = {};
        this.objects = {};
        this.activeUpdateObjects = new Set();
        this.hitTestObjects = [];

        this.lastHoverReport = {
            x: 0,
            y: 0,
            z: 0
        };

        this.hoverFunction = null;
        this.clickFunction = null;
        this.rightClickFunction = null;
        this.cameraMovedFunction = null;
        this.renderLoopFunction = null;
        this.pointerListener = null;
        this.wheelFunction = null;
        this.onZoomed = null;

        this.followCameraZOffset = DEF_CAMZ_OFFSET; //24
        this.followCameraDistance = 5;

        this.vppSize = 10;
        this.vppRatio = 0.2;
        this.chunkSize = 50;

        this.firstSetup = true;

        this.isSnowing = false;

        this.padDown = null;
        this.padUp = null;
        this.padVelocity = null;
        this.uiGamepadElement = null;
        this.gamepadDisconnectFunction = null;

        this.padControlMethod = "standard";

        this.axisStates = {};
        this.lastPadId = null;

        this.gamepadButtonStates = {
            left: null,
            right: null,
            classic: null
        };

        this.antialias = options.antialias || false;
        this.shadows = options.shadows || false;

        this.filmStrength = options.filmStrength || 0.10;

        this.squaredUp = false;

        this.forceWidth = null;
        this.forceHeight = null;

        this.lastWidth = 0;
        this.lastHeight = 0;

        this.renderScale = options.renderScale || 1.0;
        this.effectiveScale = 1;

        this.useDOFEffect = options.useDOFEffect || false;
        this.dofEffectType = options.dofEffectType || "bokeh"; // "bokeh" or "tiltshift"
        this.toyModeEnabled = options.toyMode || false; // Link's Awakening style materials

        /**
         * @type {Scroll3dPostProcessor}
         */
        this.postprocessor = null;

        /**
         * @type {AnaglyphEffect}
         */
        this.effectAnaglyph = null;
        this.useAnaglyph = options.anaglyphMode || false;

        this.filmMode = false;
        this.filmModeBW = false;

        this.currentHudCanvas = null;
        this.currentHudCanvasTexture = null;
        this.currentHudCanvasMesh = null;

        this.waterTextureUrl = options.waterTexture || null;

        if(options.position) {
            if(options.position.x) {
                this.centerPosition.x = parseInt(options.position.x);
            }

            if(options.position.y) {
                this.centerPosition.y = parseInt(options.position.y);
            }

            if(options.position.z) {
                this.centerPosition.z = parseInt(options.position.z);
            }

            if(options.position.radius != undefined) {
                this.radius = parseInt(options.position.radius);
            }

            if(options.position.phi != undefined) {
                this.phi = parseInt(options.position.phi);
            }

            if(options.position.theta != undefined) {
                this.theta = parseInt(options.position.theta);
            }
        }

        this.holderBackground = options.holderBackground || null;

        initInstance(this);
    }

    setFineScrolling(val) {
        this.fineScrolling = val;
    }

    resize() {
        setInstanceSize(this);
    }

    setZoomLocked(locked) {
        this.zoomLocked = locked;
    }

    setPadControlMethod(method) {
        this.padControlMethod = method;
    }

    setChunkMode(mode) {
        this.chunkMode = mode;
        this.shouldRender = true;
    }

    setTouchPadMode(mode, leftStick = true, rightStick = true, buttons = null) {
        this.touchPadMode = mode;

        this.virtPadLeft = leftStick;
        this.virtPadRight = rightStick;
        this.touchPadButtons = buttons || [];

        if(this.virtPad) {
            this.virtPad.leftStick = leftStick;
            this.virtPad.rightStick = rightStick;
            this.virtPad.buttons = buttons || [];
        }
    }

    addObject(options) {
        const instance = this;

        options.scene = this.scene;
        options.instance = instance;

        const obj = new WorldObject(options);
        instance.objects[obj.id] = obj;
        refreshObjectLoopMembership(obj);

        // An instanced bm object never joins the scene itself: its parts are drawn by a
        // shared InstancedMesh, and initBMObject adds it here only if it cannot be batched.
        if(obj.object && !obj.bmInstanceRequested) {

            obj.object.frustumCulled = true;

            instance.scene.add(obj.object);

            if(!obj.notHittable) {
                addObjToHittest(instance, obj, 0);
            }
        } 

        instance.shouldRender = true;

        return obj.id;
    }

    updateObject(id, options) {
        const instance = this;
        const object = instance.objects[id];

        if(!object) {
            return;
        }

        let didChange = false;


        if(options.notHittable != undefined && object.mesh) {

            removeObjFromHittest(instance,object);

            object.notHittable = options.notHittable;

            if(!object.notHittable) {
                addObjToHittest(instance, object, 0);
            }
            
            didChange = false;
        }

        if(options.x != undefined && options.x != object.x) {
            object.x = options.x;
            didChange = true;
        }

        if(options.y != undefined && options.y != object.y) {
            object.y = options.y;
            didChange = true;
        }

        if(options.z != undefined && options.z != object.z) {
            object.z = options.z;
            didChange = true;
        }

        if(options.rot != undefined && options.rot != object.rot) {
            object.rot = options.rot;
            didChange = true;
        }

        if(options.frame != undefined && object.type == "sprite" && isSpriteSheetObject(object)) {
            const nextFrame = normalizeSpriteFrame(object, options.frame);

            if(nextFrame != object.frame) {
                object.frame = nextFrame;

                if(object.mesh && object.mesh.material && object.mesh.material.map) {
                    applySpriteFrameToTexture(object.mesh.material.map, object.frameColumns, object.frameRows, object.frame);
                }
            }
        }

        if(options.animation != undefined && options.animation != object.animation) {
            object.animation = options.animation;
            didChange = true;
        }

        if(options.nightOnly != undefined) {
            const nextNightOnly = options.nightOnly === true;

            if(nextNightOnly != object.nightOnly) {
                object.nightOnly = nextNightOnly;

                if(object.type == "pointlight" || object.type == "fakelight") {
                    applyNightOnlyLightObjectState(object);
                }
            }
        }

        if(object.type == "bar") {
            let change = false;

            if(options.progress != null && options.progress != undefined ) {
                let progress = options.progress;

                if(progress > 0 && progress < 1) {
                    progress = progress * 100;
                }

                if(progress > 100) {
                    progress = 100;
                }

                if(progress < 0) {
                    progress = 0;
                }

                if(progress != object.progress) {
                    object.progress = progress;
                    change = true;
                }
            }
            if(options.color && options.color != object.color) {
                change = true;
                object.color = options.color;
            }

            if(options.scale && options.scale != object.scale) {
                change = true;
                object.scale = options.scale;
            }

            if(change) {
                updateProgressBarObject(object);
            }
            
        }

        // badge canvases are usually redrawn/replaced by the caller (game code owns
        // the drawing), so just re-sync the texture/sprite scale instead of rebuilding
        // the whole WorldObject
        if(object.type == "badge") {
            if(options.canvas != undefined && options.canvas != object.canvas) {
                object.canvas = options.canvas;

                object.mesh.material.map.dispose();
                object.mesh.material.map = new Texture(object.canvas);
                object.mesh.material.map.needsUpdate = true;
                object.mesh.material.map.colorSpace = USE_COLORSPACE;
                object.mesh.material.map.magFilter = LinearFilter;
                object.mesh.material.map.minFilter = LinearFilter;

                instance.shouldRender = true;
            } else if(options.refresh && object.mesh.material.map) {
                object.mesh.material.map.needsUpdate = true;
                instance.shouldRender = true;
            }

            if(options.scale != undefined && options.scale != object.badgeScale) {
                object.badgeScale = options.scale;
                instance.shouldRender = true;
            }

            if(object.mesh && object.canvas) {
                const aspect = object.canvas.width / object.canvas.height;
                object.mesh.scale.set(object.badgeScale * aspect, object.badgeScale, 1);
            }
        }

        if(options.color != undefined) {
            if(options.color != object.color) {
                object.color = options.color;

                if(object.type == "cube") {
                    object.mesh.material = getMaterial(object.color,object.opacity,options.texture,object.basicMat,object.emissive,object.metal,null);
                }
                
            }
        }

        if(options.positions) {
            // might need to check this one for changes better at some point
            if(object.type == "instancecube") {
                didChange = true;
                object.instancePositions = options.positions;
            }
        }

        if(options.texture != undefined) {
            if(options.texture != object.texture) {
                object.texture = options.texture;

                if(object.type == "cube") {
                    object.mesh.material = getMaterial(object.color,object.opacity,options.texture,object.basicMat,object.emissive,object.metal,null);
                } else {
                    // this will need changed eventually
                    // so it does not change the opacity of everything
                    object.mesh.material.opacity = object.opacity;
                }

                didChange = true;
                
            }
        }

        if(options.opacity != undefined) {
            if(options.opacity != object.opacity) {

                if(object.type == "cube") {
                    object.opacity = options.opacity;
                    object.mesh.material = getMaterial(object.color,object.opacity,options.texture,object.basicMat,object.emissive,object.metal,null);
                } else if(object.type == "vppInstanceItem" || object.type == "loading") {
                    // vpp models are batched into a shared InstancedMesh, so a single
                    // instance can't have its own material opacity. Instead we pull it
                    // out of the batch and render it as a one-off mesh sharing the same
                    // (cached) geometry and a cached translucent material variant.
                    setVPPObjectGhostOpacity(instance, object, options.opacity);
                } else if(object.mesh && object.mesh.material) {
                    object.opacity = options.opacity;
                    object.mesh.material.opacity = object.opacity;
                    object.mesh.material.transparent = object.opacity < 1;
                } else {
                    object.opacity = options.opacity;
                }
                
                didChange = true;
            }
        }

        if(options.src != undefined && options.src != null) {
            if(object.type == "sprite") {
                if(isSpriteSheetObject(object)) {
                    getSpriteTexture(options.src, function(baseTexture) {
                        if(object.isDisposed) {
                            return;
                        }

                        const nextMaterial = createSpriteSheetMaterial(baseTexture, object.opacity, object.frameColumns, object.frameRows, object.frame);

                        if(object.mesh) {
                            if(object.mesh.material && object.mesh.material.map) {
                                object.mesh.material.map.dispose();
                            }

                            object.mesh.material = nextMaterial;
                        } else {
                            setupSpriteObjectMesh(object, nextMaterial);
                        }

                        object.spriteSheetSource = baseTexture;
                        object.spriteSheetOwned = true;
                    });
                } else {
                    getSpriteMaterial(options.src, object.opacity, object.color,function(spriteMaterial) {
                        if(!object.isDisposed && object.mesh) {
                            object.mesh.material = spriteMaterial;
                        }
                    });
                }
            }
        }

        if(options.tiles != undefined && object.type == "fogofwar") {
            updateFogObjectTiles(object, options.tiles);
            instance.shouldRender = true;
        }

        if(didChange) {

            if(object.hasCircle) {
                const cirOb = instance.objects[object.hasCircle];

                if(cirOb) {
                    let size = object.width;

                    if(object.height > size) {
                        size = object.height;
                    }
        
                    let offset = 0;
        
                    if(size > 1) {
                        offset = (size - 1) / 2;
                    }
        
                    size = size * 0.75;

                    instance.updateObject(object.hasCircle,{
                        x: object.x + offset,
                        y: object.y + offset,
                        z: object.z - 0.48
                    });
                } else {
                    object.hasCircle = null;
                }
            }

            if(object.instanceParentId) {
                const hold = instance.vppInstances[object.instanceParentId];

                if(hold) {
                    hold.changed = true;
                }
            }

            normalizeObjectPosition(object);
        }

        instance.shouldRender = true;
    }

    removeObject(id, tries = 0) {
        const instance = this;
        const object = instance.objects[id];

        if(!object) {
            instance.removeRetryObjects.push({
                id: id,
                tries: tries + 1
            });

            if(tries > 20) {
                delete instance.objects[id];
                return true;
            }

            return false;
        }

        if(object.mesh) {
            removeFromArray(instance.hitTestObjects, object.mesh);
        }

        instance.activeUpdateObjects.delete(object);
        removeFromBMInstanceBatch(object);
        
        object.isDisposed = true;

        let andDispose = false;

        if(object.circleFor) {
            const forOb = instance.objects[object.circleFor];

            if(forOb) {
                forOb.hasCircle = null;
            }
        }

        if(object.type) {
            if(object.type == "line") {
                andDispose = true;
            }

            if(object.type == "text") {
                andDispose = true;
            }

            if(object.type == "sprite") {
                andDispose = true;
            }

            if(object.type == "fakelight") {
                andDispose = true;
            }

            if(object.type == "pointlight") {
                andDispose = true;
            }
        }

        if(object.object) {
            removeObjectFromThree(instance, object.object, andDispose);
        }

        if(object.type == "sprite" && object.spriteSheetOwned && object.mesh && object.mesh.material && object.mesh.material.map) {
            if(object.mesh.material.map.dispose) {
                object.mesh.material.map.dispose();
            }
        }

        if(object.mesh) {
            removeObjectFromThree(instance, object.mesh, andDispose);
        }

        if(object.instanceParentId) {
            const hold = instance.vppInstances[object.instanceParentId];

            if(hold) {
                removeFromArray(hold.items, object.id);
                hold.changed = true;
            }
        }

        if(object.ghostMesh) {
            instance.scene.remove(object.ghostMesh);
            object.ghostMesh = null;
        }
        
        delete instance.objects[id];

        instance.shouldRender = true;

        return true;
    }

    /** @deprecated Use chunkWaterMode and setLiquidType for per-chunk water. */
    setWater(color, zPos = 0.6) {

        if(this.waterPlane) {
            removeFromArray(this.hitTestObjects, this.waterPlane);

            this.scene.remove(this.waterPlane);
            this.waterPlane.geometry.dispose();
            this.waterPlane.material.dispose();
            this.waterPlane = null;
        }

        if(!color) {
            return;
        }

        if(!this.waterTexture) {
            if(this.waterTextureUrl) {
                this.waterTexture = TEXTURE_LOADER.load(this.waterTextureUrl);
                this.waterTexture.wrapS = this.waterTexture.wrapT = RepeatWrapping; 
                this.waterTexture.colorSpace = USE_COLORSPACE;
            } else {
                return;
            }
        }

        this.waterPosition = zPos;

        if(!this.waterGeometry) {
            this.waterGeometry = new PlaneGeometry(64, 64);
        }

        this.waterPlane = new Refractor(this.waterGeometry, {
            color: color,
            textureWidth: 1024, 
            textureHeight: 1024,
            shader: WaterRefractionShader,
            depthTest: true,
            depthWrite: false,
            clipBias: 0.003
        });


        this.waterPlane.material.uniforms.tDudv.value = this.waterTexture;

        this.waterPlane.position.set(this.centerPosition.x * 2, zPos * 2, this.centerPosition.y);
        this.waterPlane.rotation.x = - π * 0.5;

        // Ensure offscreen pass clears and isn't affected by XR/composer state
        try {
            const originalBeforeRender = this.waterPlane.onBeforeRender;
            this.waterPlane.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
                const prevAutoClear = renderer.autoClear;
                const wasXrEnabled = renderer.xr && renderer.xr.enabled;
                // force clear for refractor render target and disable XR
                renderer.autoClear = true;
                if (wasXrEnabled) {
                    renderer.xr.enabled = false;
                }
                try {
                    originalBeforeRender.call(this.waterPlane, renderer, scene, camera, geometry, material, group);
                } finally {
                    if (wasXrEnabled) {
                        renderer.xr.enabled = true;
                    }
                    renderer.autoClear = prevAutoClear;
                }
            };
        } catch(e) { /* noop safeguard */ }

        this.scene.add(this.waterPlane);
        this.hitTestObjects.push(this.waterPlane);
    }

    /**
     * Set the active camera type.
     * @param {string} cam - The camera type to set ("perspective" or "ortho").
     */
    setActiveCamera(cam = "perspective") {
        const prevCamera = this.activeCamera;

        if(cam == "ortho") {
            this.activeCamera = this.orthoCamera;
        } else {
            this.activeCamera = this.camera;
        }

        if(this.vrCamHolder) {
            this.vrCamHolder.clear();
            this.vrCamHolder.add(this.activeCamera);
        }

        // The HUD overlay is a child of the active camera. If the active
        // camera object itself changes, the HUD must be re-parented to the new
        // camera or it gets stranded on a camera that is no longer in the scene.
        if(this.currentHudCanvasMesh && prevCamera && this.activeCamera != prevCamera) {
            prevCamera.remove(this.currentHudCanvasMesh);
            this.activeCamera.add(this.currentHudCanvasMesh);
            setHudCanvasPosition(this);
        }

        initPostProcessor(this);
        setCameraPosition(this);
    }

    addChunk(data) {
        const instance = this;

        if(instance.chunkMode == "canvas") {
            addCanvasChunk(instance, data);
            return;
        }

        const defTexture = data.defTexture;

        const positions = [];
        const normals = [];
        const uvs = [];
        const indices = [];

        const waterPositions = [];
        const waterNormals = [];
        const waterUvs = [];
        const waterIndices = [];
        const waterShore = [];
        let chunkLiquidId = "water";

        let defMidBleed = null;
        let hasWater = false;

        let waterColor = "#03A9F4";

        if(data.defTexture.topBleeds) {
            defMidBleed = defTexture.top;
        }

        const defTop = getTextureIndex({
            texture: defTexture.top,
            noise: defTexture.noise,
            noiseSize: this.vppSize,
            topBlendColor: null,
            roughness: defTexture.topRoughness,
            metalness: defTexture.topMetalness
        }, data, this);

        const defMid = getTextureIndex({
            texture: defTexture.middle,
            noise: defTexture.noise,
            noiseSize: this.vppSize,
            topBlendColor: defMidBleed,
            roughness: defTexture.middleRoughness,
            metalness: defTexture.middleMetalness
        }, data, this);

        const defBot = getTextureIndex({
            texture: defTexture.middle,
            noise: defTexture.noise,
            noiseSize: this.vppSize,
            topBlendColor: null,
            roughness: defTexture.bottomRoughness,
            metalness: defTexture.bottomMetalness
        }, data, this);

        if(defTop == -1 || defMid == -1 || defBot == -1) {

            setTimeout(function() {
                instance.addChunk(data);
            }, 200);

            return;
        }

        const totalAtlasSize = curAtlasIndex * useTextureSize;

        // optional halo: data.data can carry a border of neighboring-chunk tiles (used only for
        // correct cross-chunk face culling) around the real haloSize x haloSize region - geometry
        // is only ever emitted for the real (non-halo) tiles. Defaults to 0 for full backwards compat.
        const haloOffset = data.haloOffset || 0;
        const realTileCount = data.data.length - (haloOffset * 2);

        // batch atlas rebuilds for this whole chunk build into a single rebuild instead of
        // one per new texture variant (a chunk can introduce dozens at once, e.g. road auto-tiling)
        const wasAtlasBatching = atlasBatchingActive;
        atlasBatchingActive = true;

        try {
            for(let x = haloOffset; x < haloOffset + realTileCount; x++) {
                for(let z = haloOffset; z < haloOffset + realTileCount; z++) {
                    const obj = data.data[x][z];

                    if(!obj) {
                        continue;
                    }

                    const result = addChunkObPart(instance, 
                        obj, 
                        data, 
                        x, 
                        z, 
                        defTop, 
                        defBot, 
                        defMid, 
                        defTexture, 
                        defMidBleed, 
                        positions, 
                        normals, 
                        uvs, 
                        indices, 
                        totalAtlasSize, 
                        waterColor, 
                        hasWater,
                        waterPositions,
                        waterNormals,
                        waterUvs,
                        waterIndices,
                        haloOffset,
                        waterShore
                    );

                    if(!result) {
                        return;
                    }

                    if(result.hasWater) {
                        hasWater = true;
                        chunkLiquidId = obj.liquid || chunkLiquidId;
                    }

                    waterColor = result.waterColor;
                }
            }
        } finally {
            if(!wasAtlasBatching) {
                atlasBatchingActive = false;

                if(atlasRebuildPending) {
                    atlasRebuildPending = false;
                    resetAtlasTexture();
                }
            }
        }


        let endingAssetSize = curAtlasIndex * useTextureSize;

        let rOrder = "0";

        if(data.rOrder) {
            rOrder = data.rOrder;
        }

        if(endingAssetSize != totalAtlasSize) {
            instance.addChunk(data);
            return;
        } else {

            const mesh = createLegacyChunkMesh(positions, normals, uvs, indices, data.x, data.y, instance.chunkSize, data.castShadow, curAtlasMaterial);
            const chunkId = data.x + ":" + data.y + ":" + rOrder;

            // Apply per-material shadow bias for chunks to fix seam artifacts
            applyChunkShadowBias(mesh, instance);

            // overlay chunks (roads, etc.) sit at the exact same height as the base terrain chunk, which
            // z-fights unpredictably depending on scene draw order; nudge them up a hair and force them to
            // draw after the base layer so they always win, instead of flickering/disappearing at random
            if(rOrder != "0" && rOrder != 0) {
                mesh.position.y += 0.002;
                mesh.renderOrder = 1;
            } else {
                mesh.renderOrder = 0;
            }

            let wMesh = null;

            if(hasWater) {
                if(instance.chunkWaterMode === "shader") {
                    wMesh = createChunkWaterMesh(instance, waterPositions, waterNormals, waterUvs, waterShore, waterIndices, data, chunkLiquidId);
                } else {
                    wMesh = createLegacyChunkMesh(waterPositions, waterNormals, waterUvs, waterIndices, data.x, data.y, instance.chunkSize, false, curAtlasWaterMaterial || curAtlasMaterial);
                }
            }

            // wait for this chunk's atlas texture to actually finish decoding before touching the
            // scene at all, then remove the old chunk and add the new one in the same tick - this
            // avoids ever having both, or neither, chunk present at once
            const readyPromise = curAtlasReadyPromise;

            readyPromise.then(function() {
                instance.removeChunk(data.x, data.y, rOrder, 0);

                instance.chunks[chunkId] = mesh;
                instance.scene.add(mesh);
                instance.hitTestObjects.push(mesh);

                if(wMesh) {
                    const waterChunkId = data.x + ":" + data.y + ":" + rOrder + "w";
                    instance.chunks[waterChunkId] = wMesh;
                    wMesh.renderOrder = 1;
                    wMesh.receiveShadow = false;

                    instance.scene.add(wMesh);
                    instance.hitTestObjects.push(wMesh);
                }

                clearAllParticleSystems(instance);
            });
        }

        
    }

    removeChunk(x, y, rOrder, withDelay = 0) {
        const instance = this;

        if(rOrder == null || rOrder == undefined) {
            rOrder = "0";
        }

        const chunkId = x + ":" + y + ":" + rOrder;

        // A canvas build still waiting for its images or its frame must not land after this.
        bumpChunkBuildGen(instance, chunkId);

        delete chunkCanvases[chunkId + ":" + instance.id];

        if(!instance.chunks[chunkId]) {
            return;
        }

        const chunkDat = instance.chunks[chunkId];
        const waterDat = instance.chunks[chunkId + "w"];

        if(chunkDat) {
            removeFromArray(instance.hitTestObjects, chunkDat);
        }

        if(waterDat) {
            removeFromArray(instance.hitTestObjects, waterDat);
        }

        if(withDelay && !isNaN(withDelay) && withDelay > 0) {
            setTimeout(function() {
                removeChunkObjectFromThree(instance, chunkDat);
                if(waterDat) {
                    removeChunkObjectFromThree(instance, waterDat);
                }
            }, withDelay);
        } else {
            removeChunkObjectFromThree(instance, chunkDat);
            if(waterDat) {
                removeChunkObjectFromThree(instance, waterDat);
            }
        }

        delete instance.chunks[chunkId];
        delete instance.chunks[chunkId + "w"];

        setCameraPosition(instance);
    }

    addOutlineTileGroupObject(options) {
        if(!options.tileOffset) {
            options.tileOffset = 0;
        }

        const linesToDraw = getGroupRegionLines(options.tilesArray);
        const points = [];

        for(let i = 0; i < linesToDraw.length; i++) {
            const ltd = linesToDraw[i];

            let useZ = options.z;

            if(ltd.z) {
                useZ = ltd.z;
            }

            points.push(new Vector3(ltd.x1 * 2, useZ * 2, ltd.y1 * 2));
            points.push(new Vector3(ltd.x2 * 2, useZ * 2, ltd.y2 * 2));

        }

        return this.addObject({
            type: "line",
            color: options.color,
            width: options.width,
            points: points,
            dashed: options.dashed,
            notHittable: true,
            rawTiles: options.tilesArray,
            rawZ: options.z,
            fillRef: options.fill,
            outline: options.outline,
            outlineWidth: options.outlineWidth
        });
    }

    addOutlineChunkObject(options) {
        const instance = this;

        if(!options.tileOffset) {
            options.tileOffset = 0;
        }

        let linesToDraw = getGroupRegionLines(options.tilesArray);
        let ltd;
        let points = [];

        for(let i = 0; i < linesToDraw.length; i++) {
            ltd = linesToDraw[i];

            let useZ = options.z;

            if(ltd.z) {
                useZ = ltd.z;
            }

            points.push(new Vector3((ltd.x1 * instance.chunkSize) * 2,useZ * 2,(ltd.y1 * instance.chunkSize) * 2));
            points.push(new Vector3((ltd.x2 * instance.chunkSize) * 2,useZ * 2,(ltd.y2 * instance.chunkSize) * 2));
        }

        return this.addObject({
            type: "line",
            color: options.color,
            width: options.width,
            points: points,
            dashed: options.dashed,
            notHittable: true
        });
    }

    clearAllObjects() {
        const instance = this;

        if(instance.waterPlane) {
            removeObjectFromThree(instance, instance.waterPlane, true);
        }

        // Liquid materials are shared between chunks, so chunk removal must not -- and
        // cannot -- dispose them. They must not outlive the instance, though, or every
        // scene teardown leaks one material per liquid.
        if(instance.liquidMaterials) {
            instance.liquidMaterials.forEach(function(liquidMaterial) {
                if(liquidMaterial && liquidMaterial.dispose) {
                    liquidMaterial.dispose();
                }
            });

            instance.liquidMaterials.clear();
        }

        if(instance.skydome) {
            removeObjectFromThree(instance, instance.skydome, true);
        }

        if(instance.stardome) {
            removeObjectFromThree(instance, instance.stardome, true);
        }

        if(instance.grid) {
            removeObjectFromThree(instance, instance.grid, true);
        }

        instance.waterTexture = null;
        instance.waterPlane = null;
        instance.skydome = null;
        instance.stardome = null;
        instance.grid = null;

        for(let objname in instance.objects) {
            const obj = instance.objects[objname];
            obj.isDisposed = true;
            instance.activeUpdateObjects.delete(obj);
            removeObjectFromThree(instance,obj.object,true);
        }

        disposeBMInstanceBatches(instance);

        for(let chunkid in instance.chunks) {
            let chunkParts = chunkid.split(":");

            instance.removeChunk(chunkParts[0],chunkParts[1],chunkParts[2]);
        }

        instance.objects = {};
        instance.activeUpdateObjects.clear();
        for(const material of instance.lineMaterials.values()) {
            material.dispose();
        }
        instance.lineMaterials.clear();
        instance.chunks = {};
        instance.hitTestObjects = [];

        // Particle systems are scene objects in their own right, so clearing the object
        // map above does not remove or dispose them. Reuse the same teardown path as
        // dispose() rather than dropping the map and orphaning their Points and textures.
        clearAllParticleSystems(instance);

        if(instance.vppInstances) {
            for(let insName in instance.vppInstances) {
                const instOb = instance.vppInstances[insName];

                if(!instOb) {
                    continue;
                }

                removeObjectFromThree(instance, instOb.mesh, true);

                instOb.items = [];
                instOb.mesh = null;
                instOb.rawMesh = null;
            }
        }

        instance.vppInstances = {};
        
        // Clear VPP optimization cache when clearing instances
        if(instance.vppModelCache) {
            instance.vppModelCache.clear();
        }

        clearOrientationViewer(instance);
    }

    outlineObjects(objectIds, visColor, hidColor, useSize) {

        if(!objectIds) {
            return;
        }

        if(!Array.isArray(objectIds)) {
            objectIds = [objectIds];
        }

        const instance = this;

        if(instance.postprocessor && instance.postprocessor.outline) {
            instance.postprocessor.outline.selectedObjects = [];

            if(objectIds) {
                instance.postprocessor.outline.visibleEdgeColor.set(visColor);
                instance.postprocessor.outline.hiddenEdgeColor.set(hidColor);
                instance.postprocessor.outline.pulsePeriod = Number(5);
                instance.postprocessor.outline.edgeStrength = Number(5);
                instance.postprocessor.outline.edgeGlow = Number(1);
                instance.postprocessor.outline.edgeThickness = Number(1.5);

                for(let i = 0; i < objectIds.length; i++) {
                    const object = instance.objects[objectIds[i]];
                    
                    if(object) {
                        instance.postprocessor.outline.selectedObjects.push(object.object);
                    }
                }

                return;
            }
            
        }

        instance.circleUnderObjects(objectIds,visColor,useSize);
    }

    circleUnderObjects(objectIds, visColor = "#2196F3", useSize = null) {
        const instance = this;

        clearAutoCircleObjects(instance);

        if(!objectIds) {
            return;
        }

        for(let i = 0; i < objectIds.length; i++) {
            const object = instance.objects[objectIds[i]];

            if(!object) {
                continue;
            }

            let size = object.width;

            if(object.height > size) {
                size = object.height;
            }

            let offset = 0;

            if(size > 1 && object.type != "bm") {
                offset = (size - 1) / 2;
            }

            size = size * 0.75;

            if(useSize) {
                size = useSize;
            }

            const id = instance.addObject({
                type: "circle",
                x: object.x + offset,
                y: object.y + offset,
                z: object.z - 0.48,
                color: visColor,
                radius: size,
                circleFor: object.id
            });

            instance.curAutoCircleObjects.push(id);

            object.hasCircle = id;

        }
    }

    rebuildEnvironmentMap() {
        const instance = this;
        console.log(instance);
        console.log("rebuildEnvironmentMap needs implemented or removed");
    }

    convertPositionToCoordinate(x, y) {
        const instance = this;
        return actualLocationToVirtual(instance, x, y);
    }

    setFilmModeEnabled(enabled, blackAndWhite) {
        const instance = this;

        if(!instance) {
            return;
        }

        if(!blackAndWhite) {
            blackAndWhite = false;
        }

        instance.filmMode = enabled;
        instance.filmModeBW = blackAndWhite;

        initPostProcessor(instance);
    }

    getGroundPosForOb(id, ux = null, uy = null, vsOb = null) {
        const instance = this;
        const object = instance.objects[id];

        if(!object) {
            return null;
        }

        if(ux == null) {
            ux = object.x;
        }

        if(uy == null) {
            uy = object.y;
        }

        let chkOb = null;

        if(vsOb) {
            chkOb = instance.objects[vsOb];

            // VPP instance items share a single InstancedMesh that is held in
            // `vppInstances` keyed by their meshName (instanceParentId), NOT in
            // `objects`. Resolve the holder there so we can raycast against the
            // real structure geometry.
            if(chkOb && chkOb.instanceParentId) {
                chkOb = instance.vppInstances[chkOb.instanceParentId] || instance.objects[chkOb.instanceParentId];
            }
        }

        let checkAgainst = null;

        if(chkOb) {
            // For an instanced VPP holder `.mesh` is the shared InstancedMesh;
            // for plain objects `.mesh`/`.object` is the actual geometry. Use
            // whichever exists so the cast can actually hit the structure.
            const chkMesh = chkOb.mesh || chkOb.object;

            checkAgainst = chkMesh ? [chkMesh] : [];
        } else {
            checkAgainst = [];

            for(let i = 0; i < instance.hitTestObjects.length; i++) {
                const ob = instance.hitTestObjects[i];

                if(ob == object.object || ob == object.mesh) {
                    continue;
                }

                if(ob.isDisposed) {
                    continue;
                }

                checkAgainst.push(ob);
            }
        }

        const obTop = (object.z * 2) + object.rawTallness;
        const dispTop = obTop / 2;

        let cx = ux * 2;
        let cy = uy * 2;

        if(object.type == "mesh" && object.subType == "vpp") {
            cx = (ux * 2 + (object.width));
            cy = (uy * 2 + (object.height));
            

            if(!object.isSymmetrical) {
                cx = (ux + 0.5) * 2;
                cy = (uy + 0.5) * 2;
            }
        }

        // first check from up in sky
        instance.custCastOrigin.set(cx, 9999, cy);
        instance.raycaster.set(instance.custCastOrigin, instance.custCastDirection);

        try {
            const hits = instance.raycaster.intersectObjects(checkAgainst, true);
            const checkFromSky = checkHits(hits, id);

            if(checkFromSky && checkFromSky.abs && checkFromSky.abs.z > dispTop) {
                // if hit is above the head, check from the head down
                instance.custCastOrigin.set(cx, obTop, cy);
                instance.raycaster.set(instance.custCastOrigin, instance.custCastDirection);

                const hits2 = instance.raycaster.intersectObjects(checkAgainst, true);
                const checkFromHead = checkHits(hits2, id);

                // if we have a hit above ground level, report that
                if(checkFromHead && checkFromHead.abs && checkFromHead.abs.z > object.z) {
                    return checkFromHead;
                }

                // otherwise look to the sky.  if we hit something, there is probably an overhang
                instance.raycaster.set(instance.custCastOrigin, instance.upCastDirection);

                const hits3 = instance.raycaster.intersectObjects(checkAgainst, true);
                const checkToSky = checkHits(hits3, id);

                if(checkToSky && checkToSky.abs) {

                    // final check from hit to ground.  if it is above the player, then blocked.  else return checkFromHead
                    instance.custCastOrigin.set(cx, checkToSky.abs.z * 2, cy);
                    instance.raycaster.set(instance.custCastOrigin, instance.custCastDirection);

                    const hits4 = instance.raycaster.intersectObjects(checkAgainst, true);
                    const checkBackToGround = checkHits(hits4, id);

                    if(checkBackToGround && checkBackToGround.abs && checkBackToGround.abs.z < dispTop) {
                        return checkFromHead;
                    }
                }
            }

            return checkFromSky;
        } catch(ex) {
            console.log(ex);
        }

        return null;
    }

    setOnZoomFunction(func) {
        this.onZoomed = func;
    }

    setCameraTarget(target, lerpSpeed = 0.075) {
        const instance = this;

        instance.lerpSpeed = lerpSpeed;

        if(instance.cameraTarget) {
            const tgtOb = instance.objects[instance.cameraTarget];

            if(tgtOb) {
                tgtOb.camGoal.remove(instance.activeCamera);
            }
        }

        instance.cameraTarget = target;

        if(target) {
            const obj = instance.objects[target];

            if(obj) {
                let use = obj.mesh;

                if(!use) {
                    use = obj.object;
                }

                if(!use) {
                    return;
                }

                resetObjectCameraPosition(instance,obj);

                use.updateMatrixWorld();
        
                use.localToWorld(obj.cameraTarget);
            } else {
                instance.cameraTarget = null;
            }
        }

        setCameraPosition(instance);
    }

    setSizeOutMultiplier(mult) {
        this.sizeOutMultiplier = mult;
    }

    setCamerePoleOffset(offset) {
        this.poleOffset = offset;
        setCameraPosition(this);
    }

    setPlane(options) {
        if(this.plane) {
            removeObjectFromThree(this,this.plane);
        }

        this.plane = null;

        if(!globalPlaneGeo) {
            globalPlaneGeo = new PlaneGeometry(10000, 10000);
            globalPlaneGeo.rotateX( - π / 2 );
        }

        if(!options) {

            this.plane = new Mesh( globalPlaneGeo, new MeshBasicMaterial( { visible: false } ) );
            this.scene.add(this.plane);
            this.hitTestObjects.push(this.plane);

            return;
        }

        let color = null;
        let opacity = 1;
        let texture = null;

        if(options.color) {
            color = options.color;
        }

        if(options.opacity) {
            opacity = options.opacity;
        }

        if(options.texture) {
            texture = options.texture;
        }

        let mat = getMaterial(color,opacity,texture);

        this.plane = new Mesh(globalPlaneGeo, mat);
        this.scene.add(this.plane);

        this.hitTestObjects.push(this.plane);
    }

    setGrid(options) {
        const instance = this;

        if(instance.grid) {
            removeObjectFromThree(instance, instance.grid, true);
        }

        instance.grid = null;

        if(!options) {
            return;
        }

        let width = 40;
        let segments = 20;

        if(options.width) {
            width = options.width * 2;
        }

        if(options.segments) {
            segments = options.segments;
        } else {
            segments = Math.round(width / 2);
        }

        instance.grid = new GridHelper(width, segments);

        if(options.z != undefined) {
            instance.grid.position.y = options.z * 2;
        }

        if(options.opacity != undefined) {
            instance.grid.material.opacity = options.opacity;
            instance.grid.material.transparent = true;
        }

        instance.scene.add(instance.grid);

        // GridHelper is a visual guide; keep it out of raycast hit testing by default
        // so pointer/touch placement uses the underlying plane/chunk/cube surfaces.
        if(options.hittable === true) {
            instance.hitTestObjects.push(instance.grid);
        }
    }

    setPostprocessorEnabled(enabled) {
        this.postprocessorEnabled = enabled;
        initPostProcessor(this);
    }

    setAbsoluteSize(w, h) {
        const instance = this;

        instance.forceWidth = w;
        instance.forceHeight = h;

        setInstanceSize(instance);
    }

    centerOnPosition(options) {
        if(options.x != undefined) {
            this.centerPosition.x = options.x;
        }

        if(options.y != undefined) {
            this.centerPosition.y = options.y;
        }

        if(options.z != undefined) {
            this.centerPosition.z = options.z;
        }

        if(options.phi != undefined) {
            this.phi = options.phi;
        }

        if(options.radius != undefined) {
            this.radius = options.radius;
        }

        if(options.theta != undefined) {
            this.theta = options.theta;
        }

        if(options.scale != undefined) {
            this.cameraScale = options.scale;
        }

        setCameraPosition(this);
    }

    setCameraMode(val) {
        this.cameraMode = val;
    }

    getCanvas() {
        return this.renderer.domElement;
    }

    setMinZoom(mz) {
        this.minZoom = mz;
    }

    setMaxZoom(mz) {
        this.maxZoom = mz;
    }

    setMinPhi(mp) {
        this.minPhi = mp;
    }

    setMaxPhi(mp) {
        this.maxPhi = mp;
    }

    // Set orthographic camera near and far planes for better culling control
    setOrthoCameraNearFar(near = 0.1, far = 40000) {
        if (this.orthoCamera) {
            this.orthoCamera.near = near;
            this.orthoCamera.far = far;
            this.orthoCamera.updateProjectionMatrix();
        }
    }

    setFocusMod(mod) {
        this.focusMod = mod;
        updateFOVCamera(this);
        this.activeCamera.updateMatrix();
        this.shouldRender = true;
    }

    setApertureRatio(ratio) {
        this.apertureRatio = ratio;
        updateFOVCamera(this);
        this.activeCamera.updateMatrix();
        this.shouldRender = true;
    }

    playExplosion(options) {
        let imageFile = null;
        let x = 0;
        let y = 0;
        let z = 0;

        let alpha = 1.0;
        let particles = 10;
        let velocity = 6;
        let size = 2.0;

        let colorFirst = "#ff0000";
        let colorSecond = "#00ff00";

        let maxLife = 10.0;
        let blending = "additive";

        let spread = 1.0;

        if(options) {
            if(options.spread != undefined) {
                spread = options.spread;
            }

            if(options.blending != undefined) {
                blending = options.blending;
            }

            if(options.image != undefined) {
                imageFile = options.image;
            }

            if(options.particleLife != undefined) {
                maxLife = options.particleLife;
            }
            
            if(options.x != undefined) {
                x = options.x;
            }

            if(options.y != undefined) {
                y = options.y;
            }

            if(options.z != undefined) {
                z = options.z;
            }

            if(options.size != undefined) {
                size = options.size;
            }

            if(options.zVelocity != undefined) {
                velocity = options.zVelocity;
            }

            if(options.alpha != undefined) {
                alpha = options.alpha;
            }

            if(options.startColor != undefined) {
                colorFirst = options.startColor;
            }

            if(options.endColor != undefined) {
                colorSecond = options.endColor;
            }

            if(options.particles != undefined) {
                particles = options.particles;
            }
        }

        const cSpline = getLinearColorSpline(colorFirst, colorSecond);
        const aSpline = getLinearAlphaSline(alpha);

        const instance = this;

        const systemName = imageFile + ":" + blending;

        if(!instance.particleSystems[systemName]) {
            addParticleSystem(instance, imageFile, blending);
        }

        const pSystem = instance.particleSystems[systemName];

        const sMax = spread * 2;
        const x2 = x * 2;
        const z2 = z * 2;
        const y2 = y * 2;

        for(let i = 0; i < particles; i++) {
            const ux = x2 + ((Math.random() * sMax - spread) * 1.0);
            const uy = z2 + ((Math.random() * sMax - spread) * 1.0);
            const uz = y2 + ((Math.random() * sMax - spread) * 1.0);

            const life = (Math.random() * 0.75 + 0.25) * maxLife;

            pSystem.particles.push(getNewParticle({
                position: new Vector3(ux,uy,uz),
                size: (Math.random() * 0.5 + 0.5) * size,
                colour: new Color(colorFirst),
                colorSpline: cSpline,
                alpha: alpha,
                alpheSpline: aSpline,
                life: life,
                maxLife: life,
                rotation: Math.random() * 2.0 * π,
                velocity: new Vector3(0, velocity, 0)
            }));
        }
    }

    /**
     * Set sky properties including colors, sun settings, and fog density.
     * @param {Object} options - Sky configuration options
     * @example
     * instance.setSky({
     *   top: "#87CEEB", // Sky top color
     *   bottom: "#FFFFFF", // Sky bottom color
     *   noSky: false, // Disable sky rendering
     *   fogDensity: 0.002, // Fog density
     *   sun: {
     *     color: "#FFFF00", // Sun color
     *     brightness: 0.8, // Sun brightness
     *     show: true, // Show sun
     *     angle: 45, // Sun angle in degrees
     *     yOffset: 10 // Sun vertical offset
     *   },
     *   noAutoBrightness: false // Disable automatic brightness adjustment
     * });
     */
    setSky(options) {
        clearLighting(this);

        if(!options) {
            setInstanceLight(this, "#ffffff");
            return;
        }

        this.skyTopColor = "#FFFDE7";
        this.skyBottomColor = "#E1F5FE";
        this.sunColor = "#ffffff";
        this.hemiBrightness = 0.6;

        this.showSun = false;

        this.noAutoBrightness = options.noAutoBrightness || false;

        if(options.top) {
            this.skyTopColor = options.top;
        }

        if(options.bottom) {
            this.skyBottomColor = options.bottom;
        }

        if(options.noSky != undefined) {
            this.noSky = options.noSky;
        }

        if(options.fogDensity != undefined) {
            this.fogDensity = options.fogDensity;
        }

        if(options.sun) {
            if(options.sun.color) {
                this.sunColor = options.sun.color;
            }

            if(options.sun.brightness != undefined) {
                this.hemiBrightness = options.sun.brightness;
            }

            if(options.sun.show != undefined) {
                this.showSun = options.sun.show;
            }

            if(options.sun.angle != undefined) {
                this.sunAngle = options.sun.angle;
            }

            if(options.sun.yOffset != undefined) {
                this.sunYoffset = options.sun.yOffset;
            }
        }

        addSkyObjects(this);
        setCameraPosition(this);
    }

    setDefaultWaterOpacity(op) {
        this.defaultWaterOpacity = op;
    }

    /**
     * The flat colour of the "simple" chunk-water material, used for tiles whose payload
     * names a texture instead of a colour. Pairs with `setDefaultWaterOpacity`. A payload
     * that carries a real colour keeps per-tile colours; see `parseTileColor`.
     */
    setDefaultWaterColor(color) {
        this.defaultWaterColor = color;
    }

    setSunAngle(deg) {
        if((!this.skydome && !this.noSky) || !this.stardome) {
            addSkyObjects(this);
        }

        if(this.sunAngle == deg) {
            return;
        }

        this.sunAngle = deg;

        normalizeSunPosition(this);
    }

    /**
     * Fast version of setSunAngle optimized for per-frame updates (e.g., day/night cycles)
     * Skips expensive shadow camera recalculations and only updates sun position/intensity
     * Use this in animation loops for better performance
     * @param {number} deg - Sun angle in degrees
     */
    setSunAngleFast(deg) {
        if(this.sunAngle == deg) {
            return;
        }

        this.sunAngle = deg;

        // Fast path: only update position and intensity, skip shadow camera updates
        if(this.directionalLight) {
            let cpX = this.centerPosition.x;
            let cpY = this.centerPosition.y;
            let cpZ = this.centerPosition.z;

            let pointRad = 700;

            if(this.toyModeEnabled) {
                cpY -= 14;
                pointRad = 50;
            } else {
                cpY += this.sunYoffset;
            }

            let point = getPoint(cpX, cpZ, pointRad, degreesToRadians(this.sunAngle));

            cpX = point[0];
            cpZ = point[1];

            cpX *= 2;
            cpY *= 2;
            cpZ *= 2;

            this.directionalLight.position.set(cpX, cpZ, cpY);

            if(this.sunSphere) {
                this.sunSphere.position.set(cpX, cpZ, cpY);
            }

            // Update intensity based on sun angle
            if(this.noAutoBrightness) {
                if(this.hemiBrightness > 0) {
                    this.directionalLight.castShadow = true;
                    this.directionalLight.intensity = SUN_INTENSITY;
                } else {
                    this.directionalLight.intensity = 0;
                    this.directionalLight.castShadow = false;
                }
            } else {
                if(!this.skydome && this.stardome) {
                    this.directionalLight.castShadow = true;
                    this.directionalLight.intensity = SUN_INTENSITY;
                } else {
                    if(this.sunAngle < 0 || this.sunAngle >= 184) {
                        this.directionalLight.castShadow = false;
                        this.directionalLight.intensity = 0;
                    } else {
                        this.directionalLight.castShadow = true;
                        this.directionalLight.intensity = SUN_INTENSITY;
                    }
                }
            }
        }

        this.shouldRender = true;
    }

    updateSun(options) {
        let readdNeeded = false;

        if(options.show != undefined) {
            this.showSun = options.show;

            if(!this.showSun) {
                if(this.sunSphere) {
                    removeObjectFromThree(this,this.sunSphere,true);
                }
            }
        }

        if(options.color) {
            if(options.color != this.sunColor) {
                readdNeeded = true;
                this.sunColor = options.color;
            }
            
        }

        if(options.brightness != undefined) {
            this.hemiBrightness = options.brightness;
        }
        
        if(options.angle != undefined) {
            this.sunAngle = options.angle;
        }

        if(readdNeeded) {
            addSkyObjects(this);
        } else {
            normalizeSunPosition(this);
        }
    }

    setInstanceLight(color) {
        const instance = this;

        clearLighting(instance);

        const darkerColor = LightenDarkenColor(color, -120);

        instance.ambientLight = new AmbientLight(darkerColor, SUN_INTENSITY);
        instance.scene.add(instance.ambientLight);

        instance.directionalLight = new DirectionalLight(color, SUN_INTENSITY);
        instance.directionalLight.position.set(1, 0.75, 0.5).normalize();
        instance.directionalLight.castShadow = true;
        instance.scene.add(instance.directionalLight);
    }

    setEdgeScrolling(val) {
        this.edgeScrolling = val;
    }

    setSnowing(snowing) {
        let instance = this;

        if(!instance) {
            return;
        }

        if(!snowing) {
            snowing = false;
        }

        let blending = "normal";

        let imageFile = getSnowParticleTexture();

        let systemName = imageFile + ":" + blending;

        if(snowing) {
            if(!instance.particleSystems[systemName]) {
                addParticleSystem(instance,imageFile,blending);
    
                let pSystem = instance.particleSystems[systemName];
                pSystem.isSpecial = "snow";
            }
        }

        instance.isSnowing = snowing;
    }

    setChunkWaterMode(mode) {
        if(mode !== "simple" && mode !== "shader") {
            return false;
        }

        this.chunkWaterMode = mode;
        this.shouldRender = true;
        return true;
    }

    /**
     * Define a liquid surface, replacing any definition of the same id.
     *
     * **This is the whole look, as data.** Every dial in `LIQUID_DEFAULTS` may be
     * supplied -- colours, wave speed and scale, flow direction, distortion, foam and
     * its width, how strongly the surface follows the scene's light, how bright it
     * stays when the light is gone, specular strength and tightness, fresnel, sky
     * reflection, opacity, normal scale, and an optional scrolling normal map. A
     * partial definition is valid; anything unset keeps its default.
     *
     * More than one liquid may be defined at once, so a scene can have water and lava
     * without an engine change. The engine owns the clock, the sun and the scene's
     * ambient level; the app owns everything else.
     *
     * The chunk payload decides which liquid a tile draws by naming it on the tile:
     * `{ isWater: true, liquid: "lava" }`. `isWater` alone means `"water"`.
     *
     * Replacing an existing definition rebuilds its material, and **every chunk already
     * built keeps the old one** -- a material is chosen when a chunk's mesh is created.
     * Rebuild the chunks afterwards to see the change everywhere.
     *
     * @param {string} id     Liquid id, matched by a tile's `liquid` field.
     * @param {object} definition  Any subset of `LIQUID_DEFAULTS`.
     */
    setLiquidType(id, definition) {
        const instance = this;

        if(!id || typeof id !== "string") {
            return null;
        }

        const normalized = normalizeLiquidType(id, definition);

        instance.liquidTypes.set(id, normalized);

        // Drop the built material, so the next chunk to ask gets one made from the new
        // definition. Touching a material in place would either miss the uniforms that
        // only exist when a normal map is supplied, or leave every other chunk on the
        // old look -- so a definition change is a rebuild, and the caller decides when.
        const stale = instance.liquidMaterials.get(id);

        if(stale) {
            instance.liquidMaterials.delete(id);
        }

        instance.shouldRender = true;

        return normalized;
    }

    /**
     * The definition a liquid id resolves to, or null. An id nobody defined is not an
     * error here -- `getLiquidMaterial` falls back to `"water"` -- but returning null
     * rather than a fabricated default keeps "the app asked for lava and there is no
     * lava" distinguishable from "lava is defined".
     */
    getLiquidType(id) {
        const instance = this;

        if(!id || typeof id !== "string") {
            return null;
        }

        return instance.liquidTypes.get(id) || null;
    }

    /**
     * The shared material for a liquid, built on first use.
     *
     * Shared deliberately: one material per liquid for the whole scene, so the per-frame
     * uniform update is a handful of writes no matter how many water chunks exist. That
     * only works because a chunk's water mesh marks itself `preserveMaterial` -- without
     * it, `removeObjectFromThree` disposes the material unconditionally when any chunk is
     * removed and every other chunk's water would go black.
     */
    getLiquidMaterial(id) {
        const instance = this;

        const wantedId = (id && instance.liquidTypes.has(id)) ? id : "water";

        const existing = instance.liquidMaterials.get(wantedId);

        if(existing) {
            return existing;
        }

        // The water liquid is always defined, because a tile that says `isWater` is the
        // engine's oldest way of naming water and must keep working with no setup at all.
        // A host that wants different water defines it with setLiquidType("water", ...).
        if(wantedId === "water" && !instance.liquidTypes.has("water")) {
            instance.liquidTypes.set("water", normalizeLiquidType("water", null));
        }

        const definition = instance.liquidTypes.get(wantedId);

        if(!definition) {
            return null;
        }

        // A URL is resolved here rather than in the material module, because the texture
        // loader and its cache belong to this file and a second one would download the
        // same image twice.
        let texture = definition.texture || null;
        let material = null;

        const applyBias = function(loaded) {
            const bias = measureNormalMapBias(loaded && loaded.image, loaded && loaded.colorSpace === SRGBColorSpace);

            if(bias && material) {
                material.uniforms.uNormalMapBias.value.copy(bias);
                instance.shouldRender = true;
            }
        };

        if(typeof texture === "string") {
            texture = TEXTURE_LOADER.load(texture, applyBias);
            texture.wrapS = texture.wrapT = RepeatWrapping;
            texture.colorSpace = USE_COLORSPACE;
        }

        material = createLiquidMaterial(definition, texture);

        if(texture && texture.image) {
            applyBias(texture);
        }

        instance.liquidMaterials.set(wantedId, material);

        return material;
    }

    setWaterTexture(url) {
        let instance = this;
        instance.waterTextureUrl = url;

        if(url) {
            instance.waterTexture = TEXTURE_LOADER.load(instance.waterTextureUrl);
            instance.waterTexture.wrapS = instance.waterTexture.wrapT = RepeatWrapping; 

            instance.waterTexture.colorSpace = USE_COLORSPACE;
        } else {

            if(instance.waterPlane) {
                removeObjectFromThree(instance,instance.waterPlane,true);
            }

            instance.waterTexture = null;
            instance.waterPlane = null;
        }
    }

    /**
     * Set enhanced water that works with both orthographic and perspective cameras
     * Supports optional textures for realistic effects or stylized look without
     * @param {Object} options - Water configuration options
    * @deprecated Use chunkWaterMode and setLiquidType for per-chunk water.
     */
    setSimpleWater(options) {
        const instance = this;

        // Remove existing water first
        if(instance.waterPlane) {
            removeFromArray(instance.hitTestObjects, instance.waterPlane);
            instance.scene.remove(instance.waterPlane);
            instance.waterPlane.geometry.dispose();
            instance.waterPlane.material.dispose();
            instance.waterPlane = null;
        }

        if(!options) {
            return;
        }

        // Default options
        const config = {
            deepColor: options.deepColor || "#0066AA",
            shallowColor: options.shallowColor || "#4DD0E1", 
            foamColor: options.foamColor || "#FFFFFF",
            waveSpeed: options.waveSpeed || 1.0,
            waveScale: options.waveScale || 2.0,
            normalScale: options.normalScale || 1.0,
            opacity: options.opacity || 0.85,
            reflectionStrength: options.reflectionStrength || 0.6,
            refractionStrength: options.refractionStrength || 0.3,
            textureScale: options.textureScale || 8.0,
            size: options.size || 64,
            segments: options.segments || 64,
            position: options.position || { x: 0, y: 0, z: 0.6 },
            texture: options.texture || null  // Optional texture URL or existing texture
        };

        instance.waterPosition = config.position.z;

        // Create enhanced water geometry with more segments for better waves
        if(!instance.waterGeometry || instance.waterGeometry.parameters.widthSegments < config.segments) {
            if(instance.waterGeometry) {
                instance.waterGeometry.dispose();
            }
            instance.waterGeometry = new PlaneGeometry(config.size, config.size, config.segments, config.segments);
        }

        // Handle texture loading
        let waterTexture = null;
        let hasTexture = false;

        if(config.texture) {
            if(typeof config.texture === 'string') {
                // Load texture from URL
                waterTexture = TEXTURE_LOADER.load(config.texture);
                waterTexture.wrapS = waterTexture.wrapT = RepeatWrapping;
                waterTexture.colorSpace = USE_COLORSPACE;
                hasTexture = true;
            } else if(config.texture.isTexture) {
                // Use existing texture
                waterTexture = config.texture;
                hasTexture = true;
            }
        } else if(instance.waterTexture) {
            // Use the existing water texture if available
            waterTexture = instance.waterTexture;
            hasTexture = true;
        }

        // Create enhanced shader material
        const waterMaterial = new ShaderMaterial({
            uniforms: {
                time: { value: 0.0 },
                deepColor: { value: new Color(config.deepColor) },
                shallowColor: { value: new Color(config.shallowColor) },
                foamColor: { value: new Color(config.foamColor) },
                waveSpeed: { value: config.waveSpeed },
                waveScale: { value: config.waveScale },
                normalScale: { value: config.normalScale },
                opacity: { value: config.opacity },
                depthFade: { value: 3.0 },
                reflectionStrength: { value: config.reflectionStrength },
                refractionStrength: { value: config.refractionStrength },
                waterTexture: { value: waterTexture },
                hasTexture: { value: hasTexture ? 1.0 : 0.0 },
                textureScale: { value: config.textureScale },
                cameraPosCustom: { value: new Vector3() },
                worldOffset: { value: new Vector3() }
            },
            vertexShader: EnhancedWaterShader.vertexShader,
            fragmentShader: EnhancedWaterShader.fragmentShader,
            transparent: true,
            side: DoubleSide,
            depthWrite: false
        });

        // Create water mesh
        instance.waterPlane = new Mesh(instance.waterGeometry, waterMaterial);
        
        // Position the water
        instance.waterPlane.position.set(
            (config.position.x || instance.centerPosition.x) * 2, 
            config.position.z * 2, 
            (config.position.y || instance.centerPosition.y) * 2
        );
        instance.waterPlane.rotation.x = -π * 0.5;

        // Store reference for animation
        instance.waterPlane.isSimpleWater = true;
        instance.waterPlane.isEnhancedWater = true;
        instance.waterPlane.material.userData = { startTime: performance.now() };

        instance.scene.add(instance.waterPlane);
        instance.hitTestObjects.push(instance.waterPlane);
        
        instance.shouldRender = true;
    }

    /**
     * Update enhanced water properties without recreating it
     * @param {Object} options - Water property updates
     */
    updateSimpleWater(options) {
        const instance = this;
        
        if(!instance.waterPlane || !instance.waterPlane.isSimpleWater) {
            return;
        }

        const uniforms = instance.waterPlane.material.uniforms;

        if(options.deepColor) {
            uniforms.deepColor.value.set(options.deepColor);
        }
        
        if(options.shallowColor) {
            uniforms.shallowColor.value.set(options.shallowColor);
        }
        
        if(options.foamColor) {
            uniforms.foamColor.value.set(options.foamColor);
        }
        
        if(options.waveSpeed !== undefined) {
            uniforms.waveSpeed.value = options.waveSpeed;
        }
        
        if(options.waveScale !== undefined) {
            uniforms.waveScale.value = options.waveScale;
        }
        
        if(options.normalScale !== undefined) {
            uniforms.normalScale.value = options.normalScale;
        }
        
        if(options.opacity !== undefined) {
            uniforms.opacity.value = options.opacity;
        }
        
        if(options.reflectionStrength !== undefined) {
            uniforms.reflectionStrength.value = options.reflectionStrength;
        }
        
        if(options.refractionStrength !== undefined) {
            uniforms.refractionStrength.value = options.refractionStrength;
        }
        
        if(options.textureScale !== undefined) {
            uniforms.textureScale.value = options.textureScale;
        }

        // Handle texture updates
        if(options.texture !== undefined) {
            if(options.texture) {
                if(typeof options.texture === 'string') {
                    // Load new texture from URL
                    const newTexture = TEXTURE_LOADER.load(options.texture);
                    newTexture.wrapS = newTexture.wrapT = RepeatWrapping;
                    newTexture.colorSpace = USE_COLORSPACE;
                    uniforms.waterTexture.value = newTexture;
                    uniforms.hasTexture.value = 1.0;
                } else if(options.texture.isTexture) {
                    // Use existing texture
                    uniforms.waterTexture.value = options.texture;
                    uniforms.hasTexture.value = 1.0;
                }
            } else {
                // Remove texture
                uniforms.waterTexture.value = null;
                uniforms.hasTexture.value = 0.0;
            }
        }

        instance.shouldRender = true;
    }

    setHUDCanvas(canvas) {
        const instance = this;

        if(instance.currentHudCanvas) {

            instance.activeCamera.remove(instance.currentHudCanvasMesh);

            instance.currentHudCanvas = null;
            instance.currentHudCanvasTexture = null;
            instance.currentHudCanvasMesh = null;
        }

        if(canvas) {
            instance.currentHudCanvas = canvas;
            instance.currentHudCanvasTexture = new CanvasTexture(canvas);
            instance.currentHudCanvasTexture.colorSpace = USE_COLORSPACE;

            const hudMaterial = new MeshBasicMaterial({
                map: instance.currentHudCanvasTexture,
                transparent: true,
                depthTest: false,
                side: DoubleSide
            });

            const geo = new PlaneGeometry(1,1);

            instance.currentHudCanvasMesh = new Mesh(geo,hudMaterial);

            instance.currentHudCanvasMesh.position.y = 0;
            instance.currentHudCanvasMesh.position.x = 0;

            setHudCanvasPosition(instance);
            
            instance.currentHudCanvasMesh.layers.set(1);
            instance.activeCamera.add(instance.currentHudCanvasMesh);
            
            instance.currentHudCanvasTexture.needsUpdate = true;
        }
    }

    updateHUDCanvas() {
        const instance = this;

        if(instance.currentHudCanvasTexture) {
            instance.currentHudCanvasTexture.needsUpdate = true;

            setHudCanvasPosition(instance);
        }
    }

    squareUpCanvas(square) {
        const instance = this;

        instance.squaredUp = square;
        setInstanceSize(instance);
    }

    setUseVPPFakeLighting(enabled) {
        const instance = this;
        instance.useVPPFakeLights = enabled;

        for(let objid in instance.objects) {
            const obj = instance.objects[objid];
            initVPPLightsAndEmitters(obj);
        }
    }

    setUseDynamicLighting(enabled) {
        const instance = this;

        instance.dynamicLighting = enabled;

        for(let objid in instance.objects) {
            const obj = instance.objects[objid];
            initVPPLightsAndEmitters(obj);
        }
    }

    setAutoToggleVPPLightsWithSun(enabled) {
        const instance = this;

        instance.autoToggleVPPLightsWithSun = enabled;
        syncAutoVPPLightState(instance, true);
    }

    setRotationLock(lock) {
        this.rotationLock = lock;
    }

    setRenderScale(scale) {
        const instance = this;

        if(scale == instance.renderScale) {
            return;
        }

        instance.renderScale = scale;
        
        setInstanceSize(instance);
    }

    setClickFunction(func) {
        this.clickFunction = func;
    }

    setHoverFunction(func) {
        this.hoverFunction = func;
    }

    setRightClickFunction(func) {
        this.rightClickFunction = func;
    }

    setVPPTileSize(size) {
        this.vppSize = size;
        this.vppRatio = 2 / size;
    }

    setChunkSize(size) {
        this.chunkSize = size;
    }

    setCameraMovedFunction(func) {
        this.cameraMovedFunction = func;
    }

    setRenderLoopFunction(func) {
        this.renderLoopFunction = func;
    }

    setPointerListener(listener) {
        this.pointerListener = listener;
    }

    setWheelFunction(func) {
        this.wheelFunction = func;
    }

    setShadowsEnabled(enabled) {
        const instance = this;

        if(instance.shadows == enabled) {
            return;
        }

        instance.shadows = enabled;
        instance.renderer.shadowMap.enabled = enabled;

        instance.renderer.shadowMap.needsUpdate = true;

        setCameraPosition(instance);
    }
    
    /**
     * Set shadow map resolution at runtime
     * @param {number} size - Shadow map size (must be power of 2: 512, 1024, 2048, 4096, 8192)
     */
    setShadowMapSize(size) {
        const instance = this;
        
        // Validate that size is a power of 2
        const validSizes = [512, 1024, 2048, 4096, 8192];
        if (!validSizes.includes(size)) {
            console.warn("Shadow map size must be a power of 2 (512, 1024, 2048, 4096, 8192). Using closest valid size.");
            // Find closest valid size
            size = validSizes.reduce((prev, curr) => 
                Math.abs(curr - size) < Math.abs(prev - size) ? curr : prev
            );
        }
        
        if(instance.shadowMapSize === size) {
            return; // No change needed
        }
        
        instance.shadowMapSize = size;
        
        // Properly update shadow map size at runtime if directional light exists
        if(instance.directionalLight && instance.enhancedShadowQuality) {
            // Store current shadow settings
            const currentBias = instance.directionalLight.shadow.bias;
            const currentNormalBias = instance.directionalLight.shadow.normalBias;
            
            // Dispose of the old shadow map to free WebGL resources
            if(instance.directionalLight.shadow.map) {
                instance.directionalLight.shadow.map.dispose();
                instance.directionalLight.shadow.map = null;
            }
            
            // Update shadow map size
            instance.directionalLight.shadow.mapSize.width = size;
            instance.directionalLight.shadow.mapSize.height = size;
            
            // Force shadow system to recreate the shadow map with new size
            instance.directionalLight.shadow.needsUpdate = true;
            
            // Restore shadow settings
            instance.directionalLight.shadow.bias = currentBias;
            instance.directionalLight.shadow.normalBias = currentNormalBias;
            
            console.log("Shadow map size updated to:", size + "x" + size);
        }

        // Mark shadow system for complete update
        instance.renderer.shadowMap.needsUpdate = true;
        
        // Force a render to apply changes
        instance.shouldRender = true;
        
        setCameraPosition(instance);
    }
    
    /**
     * Control shadow bias mode for terrain vs character shadows
     * @param {boolean} useTerrainBias - True for terrain mode (fixes seams), false for character mode (accurate ground contact)
     */
    setTerrainShadowBias(useTerrainBias) {
        const instance = this;
        
        if(instance.useTerrainShadowBias === useTerrainBias) {
            return;
        }
        
        instance.useTerrainShadowBias = useTerrainBias;
        
        // Update the shadow bias immediately (only if not using per-material bias)
        if(instance.directionalLight && instance.enhancedShadowQuality && !instance.usePerMaterialShadowBias) {
            instance.directionalLight.shadow.bias = useTerrainBias ? -0.0005 : 0;
        }
        
        setCameraPosition(instance);
    }
    
    /**
     * Enable/disable per-material shadow bias (chunks get bias, characters don't)
     * This is the "best of both worlds" approach for shadow quality
     * @param {boolean} usePerMaterialBias - True for per-material bias, false for global bias
     */
    setPerMaterialShadowBias(usePerMaterialBias) {
        const instance = this;
        
        if(instance.usePerMaterialShadowBias === usePerMaterialBias) {
            return;
        }
        
        instance.usePerMaterialShadowBias = usePerMaterialBias;
        
        // Update shadow settings immediately
        if(instance.directionalLight && instance.enhancedShadowQuality) {
            if(usePerMaterialBias) {
                // Set global bias to zero, chunks will handle their own bias
                instance.directionalLight.shadow.bias = 0;
            } else {
                // Revert to global terrain bias setting
                instance.directionalLight.shadow.bias = instance.useTerrainShadowBias ? -0.0005 : 0;
            }
        }
        
        setCameraPosition(instance);
    }

    setAntialiasingEnabled(enabled) {
        const instance = this;

        instance.antialias = enabled;

        if(instance.renderer) {
            instance.renderer.antialias = enabled;
        }

        rebuildInstanceRenderer(instance);
    }

    setDOFEnabled(enabled) {
        const instance = this;

        instance.useDOFEffect = enabled;

        initPostProcessor(instance);
    }

    setFilmModeStrength(strength) {
        const instance = this;

        instance.filmStrength = strength;

        initPostProcessor(instance);
    }

    // Set DOF effect type: "bokeh" (default) or "tiltshift"
    setDOFEffectType(type) {
        const instance = this;
        
        if (type === "bokeh" || type === "tiltshift") {
            instance.dofEffectType = type;
            
            // Reinitialize post processor with new effect type
            if (instance.useDOFEffect) {
                initPostProcessor(instance);
            }
        }
    }

    // Original bokeh DOF control methods
    setDOFFocus(distance) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.bokeh) {
            instance.postprocessor.bokeh.uniforms.focus.value = distance;
            instance.shouldRender = true;
        }
    }

    setDOFAperture(aperture) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.bokeh) {
            instance.postprocessor.bokeh.uniforms.aperture.value = aperture;
            instance.shouldRender = true;
        }
    }

    setDOFMaxBlur(maxblur) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.bokeh) {
            instance.postprocessor.bokeh.uniforms.maxblur.value = maxblur;
            instance.shouldRender = true;
        }
    }

    setDOFFocusOnObject(objectId) {
        const instance = this;
        const object = instance.objects[objectId];
        
        if (object && instance.postprocessor && instance.postprocessor.bokeh) {
            // Calculate distance from camera to object
            const objWorldPos = new Vector3(object.x * 2, object.z * 2, object.y * 2);
            const distance = objWorldPos.distanceTo(instance.activeCamera.position);
            
            instance.setDOFFocus(distance);
        }
    }

    // Tilt-shift control methods
    setTiltShiftFocus(focusHeight) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.tiltShift) {
            instance.postprocessor.tiltShift.uniforms.focusHeight.value = focusHeight;
            instance.shouldRender = true;
        }
    }

    setTiltShiftFocusWidth(focusWidth) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.tiltShift) {
            instance.postprocessor.tiltShift.uniforms.focusWidth.value = focusWidth;
            instance.shouldRender = true;
        }
    }

    setTiltShiftBlur(blurAmount) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.tiltShift) {
            // Scale blur amount with render scale to maintain consistent appearance
            const scaledBlurAmount = blurAmount * instance.renderScale;
            instance.postprocessor.tiltShift.uniforms.blurAmount.value = scaledBlurAmount;
            instance.shouldRender = true;
        }
    }

    // Update tilt-shift parameters to compensate for current render scale
    updateTiltShiftForRenderScale() {
        const instance = this;
        
        if(instance.postprocessor && instance.postprocessor.tiltShift) {
            const currentBlurAmount = instance.postprocessor.tiltShift.uniforms.blurAmount.value;
            const baseBlurAmount = currentBlurAmount / (instance.renderScale || 1);
            instance.postprocessor.tiltShift.uniforms.blurAmount.value = baseBlurAmount * instance.renderScale;
            instance.shouldRender = true;
        }
    }

    setTiltShiftParams(focusHeight = 0.5, focusWidth = 0.3, blurAmount = 3.0) {
        const instance = this;
        
        if (instance.postprocessor && instance.postprocessor.tiltShift) {
            instance.postprocessor.tiltShift.uniforms.focusHeight.value = focusHeight;
            instance.postprocessor.tiltShift.uniforms.focusWidth.value = focusWidth;
            
            // Scale blur amount inversely with render scale to maintain consistent blur appearance
            const scaledBlurAmount = blurAmount * instance.renderScale;
            instance.postprocessor.tiltShift.uniforms.blurAmount.value = scaledBlurAmount;
            instance.shouldRender = true;
        }
    }

    // Enable/disable Link's Awakening style "toy" materials
    setToyMode(enabled) {
        const instance = this;

        instance.toyModeEnabled = enabled;
        globalToyModeEnabled = enabled;
        
        // Clear material cache to force regeneration with new settings
        for(let matName in commonMaterials) {
            delete commonMaterials[matName];
        }
        
        // Update atlas material if it exists
        if(curAtlasMaterial) {
            setChunkTextureAtlas(cavasTextureAtlas);
        }

        if(bmLoader && enabled) {
            bmLoader.defMaterial = "phong";
        }
        
        // Don't automatically change lighting - let user control it
        
        instance.shouldRender = true;
    }

    // Set up optimal lighting for toy mode
    setToyModeLighting() {
        const instance = this;
        
        // Brighter, more even lighting for toy aesthetic
        instance.setSky({
            sun: {
                color: "#ffffff",
                brightness: 1.2,        // Brighter than normal
                angle: 45               // Good angle for even lighting
            },
            top: "#B8E6FF",            // Slightly blue-tinted sky
            bottom: "#ffffff"          // Bright bottom
        });
    }

    setGamepadListeners(down, up, velocity, blockADL = false, onDisconnect = null) {
        const instance = this;

        instance.padDown = down;
        instance.padUp = up;
        instance.padVelocity = velocity;
        instance.gamepadDisconnectFunction = onDisconnect;

        if(blockADL) {
            GPH.setADLInstance(null);
        }
    }

    setUIGamepadElement(element, withFocus) {
        const instance = this;

        instance.uiGamepadElement = element;

        if(withFocus) {
            GPH.setGamepadTitleItem(withFocus);
        } else {
            GPH.clearGamepadTitleItem();
        }
    }

    // Mobile performance optimization method
    enableMobileOptimizations() {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        
        if (isMobile) {
            this.setShadowsEnabled(false);
            this.setAntialiasingEnabled(false);
            this.setDOFEnabled(false);
            this.setRenderScale(0.75); // Reduce render resolution
            
            // Disable expensive post-processing
            this.filmMode = false;
            this.useDOFEffect = false;
            
            // Set mobile-optimized texture sizes
            setMobileOptimizedTextures();
            
            // Enable VPP processing optimization only
            this.enableVPPOptimization();
        }
    }

    // Enable VPP processing optimization (this is the real fix for chunk loading lag)
    enableVPPOptimization() {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        
        if (isMobile) {
            this.setVPPOptimization(2, 6); // More conservative on mobile
        } else {
            this.setVPPOptimization(4, 10); // Less conservative on desktop
        }
    }

    // Dynamic performance scaling based on FPS
    enableAdaptivePerformance(targetFPS = 30) {
        const instance = this;
        instance.targetFPS = targetFPS;
        instance.performanceCheckInterval = setInterval(() => {
            if (instance.curFPS < targetFPS * 0.8) {
                // Performance is poor, reduce quality
                if (instance.renderScale > 0.5) {
                    instance.setRenderScale(instance.renderScale * 0.9);
                }
                if (instance.shadows) {
                    instance.setShadowsEnabled(false);
                }
            } else if (instance.curFPS > targetFPS * 1.2 && instance.renderScale < 1.0) {
                // Performance is good, can increase quality
                instance.setRenderScale(Math.min(1.0, instance.renderScale * 1.05));
            }
        }, 2000); // Check every 2 seconds
    }

    disableAdaptivePerformance() {
        if (this.performanceCheckInterval) {
            clearInterval(this.performanceCheckInterval);
            this.performanceCheckInterval = null;
        }
    }





    // Set VPP processing performance settings (this is the key optimization)
    setVPPOptimization(maxVPPPerFrame = 3, processingBudgetMs = 8) {
        this.maxVPPInstancesPerFrame = maxVPPPerFrame;
        this.vppProcessingBudget = processingBudgetMs;
    }

    // Check if we're currently experiencing performance issues
    isHeavyLoading() {
        return this.curFPS < 20;
    }

    enterVRMode(callback) {
        const instance = this;

        if(instance.xr) {
            navigator.xr.requestSession("immersive-vr",{
                optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking", "layers"]
            }).then(async function(session) {

                instance.vrSession = session;

                if(GPH) {
                    GPH.setVRSession(session);
                }

                session.addEventListener("end", function() {

                    instance.vrSession = null;

                    if(GPH) {
                        GPH.setVRSession(null);
                    }

                    zeroOutCameraPosition(instance);

                    instance.shouldRender = true;
                    updateFOVCamera(instance);
                    instance.activeCamera.updateMatrix();

                    setCameraPosition(instance);
                    instance.updateHUDCanvas();

                    if(callback) {
                        callback();
                    }

                    setTimeout(onResize, 150);

                    instance.activeCamera.updateMatrix();
                });

                zeroOutCameraPosition(instance);

                await instance.renderer.xr.setSession(session); 

                instance.shouldRender = true;
                updateFOVCamera(instance);
                instance.activeCamera.updateMatrix();

                setCameraPosition(instance);
                instance.updateHUDCanvas();

                instance.activeCamera.updateMatrix();
            });
        } else {
            if(callback) {
                callback();
            }
        }
    }

    exitVRMode() {
        const instance = this;

        if(instance.vrSession) {
            instance.vrSession.end();
        }
    }

    handleInstanceGamepadInput() {
        console.log("handleInstanceGamepadInput depreciated, switch to new implementation");
    }

    getCameraRadius() {
        return this.radius;
    }

    getCameraPosition() {
        let instance = this;

        const hp1 = actualLocationToVirtual(instance,0,0);
        const hp2 = actualLocationToVirtual(instance,instance.canvas.width,0);
        const hp3 = actualLocationToVirtual(instance,instance.canvas.width,instance.canvas.height);
        const hp4 = actualLocationToVirtual(instance,0,instance.canvas.height);
        
        return {
            x: instance.centerPosition.x,
            y: instance.centerPosition.y,
            z: instance.centerPosition.z,
            phi: instance.phi,
            radius: instance.radius,
            theta: instance.theta,
            corners: {
                tl: hp1,
                tr: hp2,
                br: hp3,
                bl: hp4
            }
        };
    }

    getCamera() {
        return this.activeCamera;
    }

    getCameraPitchAndRotation() {
        const instance = this;

        let usePitch = instance.activeCamera.rotation.x;
        let useRotation = instance.activeCamera.rotation.y;

        if(instance.vrSession) {
            instance.activeCamera.getWorldDirection(instance.cameraVector);
            useRotation = Math.atan2(instance.cameraVector.x,instance.cameraVector.z) + π;
        }

        return {
            pitch: usePitch,
            rotation: useRotation - ONE_POINT_FIVE_π
        };
    }

    setOrientationViewer(holder) {
        const instance = this;

        if(!instance) {
            return;
        }

        clearOrientationViewer(instance);

        if(holder) {

            instance.orientationHolder = holder;

            instance.orientationScene = new Scene();

            instance.orientationCamera = new PerspectiveCamera( 75, holder.offsetWidth / holder.offsetHeight, 0.05, 1000 );


            instance.orientationRenderer = new WebGLRenderer({
                alpha: true
            });
            instance.orientationRenderer.setSize(holder.offsetWidth, holder.offsetHeight);

            holder.appendChild(instance.orientationRenderer.domElement);

            const piece = new BoxGeometry(1, 1, 1).toNonIndexed();

            const material = new MeshBasicMaterial({
                vertexColors: true
            });


            const positionAttribute = piece.getAttribute("position");
            const colors = [];
            
            const color = new Color();

            let face = 0;
            
            for (let i = 0; i < positionAttribute.count; i += 6) {
                color.setHex(getHexForFace(face));
            
                colors.push(color.r, color.g, color.b);
                colors.push(color.r, color.g, color.b);
                colors.push(color.r, color.g, color.b);
            
                colors.push(color.r, color.g, color.b);
                colors.push(color.r, color.g, color.b);
                colors.push(color.r, color.g, color.b);

                face++;
            }
            
            // define the new attribute
            piece.setAttribute("color", new Float32BufferAttribute(colors, 3));

            instance.orientationCube = new Mesh(piece,material);
            instance.orientationScene.add(instance.orientationCube);

            instance.orientationCamera.position.z = 2.4;

            instance.orientationRenderer.domElement.onclick = function(e){
                let x = e.clientX;
                let y = e.clientY;

                x -= getOffset(holder).left;
                y -= getOffset(holder).top;

                let mouse = { 
                    x : (x / holder.offsetWidth ) * 2 - 1, 
                    y : -( y / holder.offsetHeight ) * 2 + 1
                };

                instance.raycaster.setFromCamera(mouse, instance.orientationCamera);
                let hits = instance.raycaster.intersectObjects(instance.orientationScene.children);

                if(hits && hits.length == 1) {
                    let fi = hits[0].faceIndex;

                    // right 
                    if(fi == 0 || fi == 1) {
                        instance.theta = 180;
                        instance.phi = 0;

                        setCameraPosition(instance);
                    }

                    // left 
                    if(fi == 2 || fi == 3) {
                        instance.theta = 540;
                        instance.phi = 0;

                        setCameraPosition(instance);
                    }

                    // top 
                    if(fi == 4 || fi == 5) {
                        instance.theta = 0;
                        instance.phi = 180;

                        setCameraPosition(instance);
                    }

                    // bottom 
                    if(fi == 6 || fi == 7) {
                        instance.theta = 0;
                        instance.phi = -180;

                        setCameraPosition(instance);
                    }

                    // face front
                    if(fi == 8 || fi == 9) {
                        instance.theta = 0;
                        instance.phi = 0;

                        setCameraPosition(instance);
                    }

                    // back front
                    if(fi == 10 || fi == 11) {
                        instance.theta = 360;
                        instance.phi = 0;

                        setCameraPosition(instance);
                    }
                }
            };
        }
    }

    dispose() {
        const instance = this;

        if(instance.renderer) {
            instance.renderer.setAnimationLoop(null);
        }

        // Clean up performance monitoring
        instance.disableAdaptivePerformance();

        delete scrollInstances[instance.id];

        instance.clearAllObjects();

        clearAllParticleSystems(instance);

        instance.renderer = null;
        instance.scene = null;
        instance.camera = null;
        instance.activeCamera = null;
        instance.centerObject = null;
        instance.vrCamHolder = null;
        instance.canvas = null;
        instance.mouse = null;
        instance.raycaster = null;
        instance.waterTexture = null;
        instance.waterPlane = null;
        instance.effectAnaglyph = null;
        instance.postprocessor = null;

        instance.holder.innerHTML = "";
    }
}

function resolveNotHittable(options, defNoHit) {
    return options && options.notHittable !== undefined ? options.notHittable : defNoHit;
}

class WorldObject {
    constructor(options) {
        this.id = options.useId || guid();

        this.object = new Object3D();
        this.mesh = options.mesh || null;

        this.isDisposed = false;
        this.blockInstancing = options.blockInstancing || false;

        this.x = options.x || 0;
        this.y = options.y || 0;
        this.z = options.z || 0;
        this.centerInTile = options.centerInTile || false;
        this.opacity = options.opacity || 1;
        this.type = options.type;
        this.subType = options.subType || null;
        this.animation = options.animation || null;
        this.rot = options.rot || 0;
        this.frame = Math.floor(Number(options.frame) || 0);
        this.frameColumns = Math.max(1, Math.floor(Number(options.frameColumns) || 1));
        this.frameRows = Math.max(1, Math.floor(Number(options.frameRows) || 1));
        this.spriteSheetSource = null;
        this.spriteSheetOwned = false;
        this.width = options.width || 1;
        this.height = options.height || 1;
        this.rawTallness = 2;
        this.color = options.color || null;
        this.color2 = options.color2 || null;
        this.variables = options.variables || {};
        this.absPos = options.absPos || false;
        this.shadow = options.shadow || false;
        this.flickers = options.flickers || false;
        this.nightOnly = options.nightOnly === true;

        this.bmAnimationsRef = null;
        this.bmAnimAccum = 0;
        this.bmAnimPhase = undefined;

        // opt-in: draw a static, non-hittable bm model through a shared InstancedMesh batch
        this.bmInstanceRequested = options.type == "bm" && options.instanced === true;
        this.bmBatch = null;
        this.bmSlot = -1;
        this.bmParts = null;
        this.bmShared = null;

        let defNoHit = false;

        if(this.type == "sprite" || this.type == "fakelight" || this.type == "badge" || this.type == "fogofwar") {
            defNoHit = true;
        }

        this.notHittable = resolveNotHittable(options, defNoHit);
        this.texture = options.texture || null;
        this.points = options.points || [];
        this.dashed = options.dashed || false;
        this.outline = options.outline || null;
        this.outlineWidth = options.outlineWidth || 0;
        // opt-in overrides for objects that must always draw above/below the usual
        // depth-sorted scene (e.g. a world-border line that must beat the fog overlay)
        this.renderOrder = options.renderOrder;
        this.depthTest = options.depthTest;
        this.text = options.text || null;
        this.bars = options.bars || [];
        this.canvas = options.canvas || null;
        this.badgeScale = options.scale || 1;
        this.shadows = options.shadows || true;
        this.shadow = options.shadow || false;
        this.radius = options.radius || 1;
        this.intensity = options.intensity || 1; 
        this.basicMat = options.basicMat || options.useBasic || false;
        this.useLights = options.useLights || true;
        this.scale = options.scale || 1;
        // NOTE: intentionally not "options.isSymmetrical || true" - that pattern always
        // evaluates to true (even when isSymmetrical is explicitly false), so it silently
        // ignored the option entirely. This preserves the old always-true default for
        // every existing caller (none pass this option today) while finally letting a
        // caller opt out with isSymmetrical:false.
        this.isSymmetrical = options.isSymmetrical === false ? false : true;
        this.emissive = options.emissive || null;
        this.metal = options.metal || false;
        this.scene = options.scene || null;
        this.custCanvas = null;
        this.custContext = null;
        this.vppData = options.vppData || null;
        this.vppPath = options.vppPath || null;
        this.instance = options.instance || null;
        this.vppMeshNameRef = null;
        this.progress = options.progress || 0;
        this.barTexture = null;
        this.tiles = options.tiles || null;
        this.exploredOpacity = options.exploredOpacity;
        this.file = options.file || null;
        this.rawTiles = options.rawTiles || null;
        this.fillRef = options.fillRef || null;
        this.rawZ = options.rawZ || 0;
        this.src = options.src || null;

        this.lights = [];
        this.emitters = [];

        this.hasCircle = null;
        this.circleFor = options.circleFor || null;

        // standalone transparent mesh used to temporarily render this object
        // outside of its InstancedMesh batch (e.g. hover ghosting)
        this.ghostMesh = null;

        // for camera follow mode
        this.camGoal = new Object3D();
        this.cameraTarget = new Vector3();
        this.cameraPosition = new Vector3();
        
        this.instancePositions = options.positions || [];
        this.instanceCount = options.count || DEF_INSTANCE_COUNT;

        this.instanceMatrix = new Matrix4();
        this.instancePosition = new Vector3();
        this.instanceRotation = new Euler();
        this.instanceQuaternion = new Quaternion();
        this.instanceScale = new Vector3();

        this.instanceParentId = null;

        initWorldObject(this);
    }
}

class LinearSpline {
    constructor(lerp) {
        this.points = [];
        this.lerp = lerp;
    }

    AddPoint(t, d) {
        this.points.push([t,d]);
    }

    Get(t) {
        let p1 = 0;

        for (let i = 0; i < this.points.length; i++) {
            if (this.points[i][0] >= t) {
                break;
            }

            p1 = i;
        }

        const p2 = Math.min(this.points.length - 1, p1 + 1);

        if (p1 == p2) {
            return this.points[p1][1];
        }

        return this.lerp(
            (t - this.points[p1][0]) / (
                this.points[p2][0] - this.points[p1][0]),
            this.points[p1][1], this.points[p2][1]);
    }
}

class ParticleSystem {
    constructor(params) {

        const PS = this;

        this.params = params;
        this.isSpecial = null;

        let useBlending = AdditiveBlending;

        if(params.blending && params.blending == "normal") {
            useBlending = NormalBlending;
        }

        let pointMP = window.innerHeight / (2.0 * Math.tan(0.5 * 60.0 * ONE_EIGHTY_π));

        this.uniforms = {
            diffuseTexture: {
                value: TEXTURE_LOADER.load(PS.params.image)
            },
            pointMultiplier: {
                value: pointMP
            }
        };

        this.uniforms.diffuseTexture.value.colorSpace = USE_COLORSPACE;

        this.material = new ShaderMaterial({
            uniforms: PS.uniforms,
            vertexShader: PARTICLE_VERTEX_SHADER,
            fragmentShader: PARTICLE_FRAGMENT_SHADER,
            blending: useBlending,//AdditiveBlending
            depthTest: true,
            depthWrite: false,
            transparent: true,
            vertexColors: true
        });

        this.particles = [];

        this.geometry = new BufferGeometry();
        this.geometry.setAttribute("position", new Float32BufferAttribute([], 3));
        this.geometry.setAttribute("size", new Float32BufferAttribute([], 1));
        this.geometry.setAttribute("colour", new Float32BufferAttribute([], 4));
        this.geometry.setAttribute("angle", new Float32BufferAttribute([], 1));

        this.points = new Points(this.geometry, this.material);
        this.points.frustumCulled = false;

        params.scene.add(this.points);

        this.alphaSpline = new LinearSpline((t, a, b) => {
            return a + t * (b - a);
        });

        this.alphaSpline.AddPoint(0.0, 0.0);
        this.alphaSpline.AddPoint(0.1, 1.0);
        this.alphaSpline.AddPoint(0.6, 1.0);
        this.alphaSpline.AddPoint(1.0, 0.0);

        this.colourSpline = new LinearSpline((t, a, b) => {
            const c = a.clone();
            return c.lerp(b, t);
        });

        this.colourSpline.AddPoint(0.0, new Color("#666666"));
        this.colourSpline.AddPoint(1.0, new Color("#000000"));

        this.sizeSpline = new LinearSpline((t, a, b) => {
            return a + t * (b - a);
        });


        this.sizeSpline.AddPoint(0.0, 0.5);
        this.sizeSpline.AddPoint(0.5, 2.5);
        this.sizeSpline.AddPoint(1.0, 0.5);
    }
}

class Particle {
    constructor() {
        this.position = null;
        this.size = null;
        this.colour = null;
        this.colorSpline = null;
        this.alpha = 0.0;
        this.alpheSpline = null;
        this.life = 0.0;
        this.maxLife = 0.0;
        this.rotation = 0.0;
        this.velocity = null;
    }
}

function skyVertexShader() {
    return `
    varying vec3 vWorldPosition;

    void main() {

        vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
        vWorldPosition = worldPosition.xyz;

        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

    }
    `;
}

function skyFragmentShader() {
    return `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    uniform float offset;
    uniform float exponent;

    varying vec3 vWorldPosition;

    void main() {

        float h = normalize( vWorldPosition + offset ).y;
        gl_FragColor =vec4( mix( bottomColor, topColor, max( pow( max( h , 0.0), exponent ), 0.0 ) ), 1.0 );

    }
    `;

    // gl_FragColor = LinearTosRGB(vec4( mix( bottomColor, topColor, max( pow( max( h , 0.0), exponent ), 0.0 ) ), 1.0 ));
}

function setupFog(instance) {
    let skydomeOpacity = 0;

    if(instance.skydome && instance.stardome) {
        
        if(instance.sunAngle >= 181 && instance.sunAngle <= 184) {
            const diff = 184 - instance.sunAngle;
            skydomeOpacity = 1 - (diff / 3);
        }

        if(instance.sunAngle <= 359 && instance.sunAngle >= 356) {
            const diff = 359 - instance.sunAngle;
            skydomeOpacity = (diff / 3);
        }

            
        if(instance.sunAngle < 356 && instance.sunAngle > 184) {
            skydomeOpacity = 1;
        }   

        if(skydomeOpacity == 1) {
            instance.scene.fog = new FogExp2("#000000", instance.fogDensity);
            return;
        }
    } else {
        if(instance.stardome) {
            instance.scene.fog = new FogExp2("#000000", instance.fogDensity);
            return;
        }
    }

    instance.scene.fog = new FogExp2(instance.skyBottomColor, instance.fogDensity);
}

function getPoint(c1, c2, radius, angle){
    return [c1+Math.cos(angle)*radius,c2+Math.sin(angle)*radius];
}

function degreesToRadians(degrees) {
    return degrees * (π/180);
}

function drawSnowSegment(context, segmentLength, branchLength) {
    context.beginPath();
    context.moveTo(0,0);
    context.lineTo(segmentLength,0);
    context.stroke();
    context.translate(segmentLength,0);
    if (branchLength > 0) {
        drawSnowBranch(context, branchLength, 1);
        drawSnowBranch(context, branchLength, -1);
    }
}

function drawSnowBranch(context, branchLength, direction) {
    context.save();
    context.rotate(direction*π/3);
    context.moveTo(0,0);
    context.lineTo(branchLength,0);
    context.stroke();
    context.restore();
}

function onPadDown(id, btn) {

    for(let sid in scrollInstances) {
        const instance = scrollInstances[sid];

        let button = GPH.standardButtonConversion(btn);

        if(id && id.toString().indexOf("vr") == 0) {
            button = GPH.vrPadButtonConversion(btn, id);
        }

        if(instance.uiGamepadElement) {

            if(button == "b" && instance.padDown) {
                instance.padDown(id, button);
                return;
            }

            const handled = GPH.handleUIGamepadSelection(instance.uiGamepadElement, btn);

            if(!handled && instance.padDown) {
                instance.padDown(id, button);
            }

            return;
        }

        instance.lastPadId = id;
            
        if(instance.padControlMethod == "standard") {
            if(button == "a" || button == "rt") {
                if(instance.clickFunction) {
                    const x = instance.lastWidth / 2;
                    const y = instance.lastHeight / 2;

                    const hitPosition = actualLocationToVirtual(instance, x, y);

                    if(hitPosition.z < 0) {
                        hitPosition.z = 0;
                    }

                    instance.clickFunction(
                        buildInteractionResult(instance, {
                            down: false
                        }, hitPosition, x, y, "gamepad")
                    );
                }
                
            }

            if(button == "lt") {
                if(instance.rightClickFunction) {
                    const x = instance.lastWidth / 2;
                    const y = instance.lastHeight / 2;

                    const hitPosition = actualLocationToVirtual(instance, x, y);

                    if(hitPosition.z < 0) {
                        hitPosition.z = 0;
                    }

                    instance.rightClickFunction(
                        buildInteractionResult(instance, {
                            down: false
                        }, hitPosition, x, y, "gamepad")
                    );
                }
            }
        }
            

        if(instance.padDown) {
            instance.padDown(id, button, btn);
        }
    }
}

function onPadUp(id, btn) {

    for(let sid in scrollInstances) {
        const instance = scrollInstances[sid];

        if(instance.uiGamepadElement) {
            return;
        }

        instance.lastPadId = id;

        let button = GPH.standardButtonConversion(btn);

        if(id && id.toString().indexOf("vr") == 0) {
            button = GPH.vrPadButtonConversion(btn, id);
        }


        if(instance.padUp) {
            instance.padUp(id, button, btn);
        }
    }
}

function onPadVelocity(id, axis, val) {

    for(let sid in scrollInstances) {
        const instance = scrollInstances[sid];

        if(instance.uiGamepadElement) {
            return;
        }

        if(instance.padControlMethod == "standard") {
            instance.axisStates[axis] = val;
        } 
        
        instance.lastPadId = id;

        if(instance.padVelocity) {
            instance.padVelocity(id, axis, val);
        }
    }

}

function onPadDisconnect(e) {
    const padId = e.idx;

    for(let sid in scrollInstances) {
        const instance = scrollInstances[sid];

        if(instance.gamepadDisconnectFunction) {
            instance.gamepadDisconnectFunction(padId);
        }

        if(instance.lastPadId == padId) {
            instance.lastPadId = null;
        }
    }
}

function resetAtlasTexture() {
    let totalAtlasSize = curAtlasIndex * useTextureSize;
    
    let atlasCanvas = document.createElement("canvas");
    let roughnessCanvas = document.createElement("canvas");
    let metalnessCanvas = document.createElement("canvas");

    atlasCanvas.style.imageRendering = "pixelated";
    roughnessCanvas.style.imageRendering = "pixelated";
    metalnessCanvas.style.imageRendering = "pixelated";

    let atlasContext = atlasCanvas.getContext("2d");
    let roughnessContext = roughnessCanvas.getContext("2d");
    let metalnessContext = metalnessCanvas.getContext("2d");

    atlasContext.imageSmoothingEnabled = false;
    roughnessContext.imageSmoothingEnabled = false;
    metalnessContext.imageSmoothingEnabled = false;

    atlasCanvas.width = totalAtlasSize;
    atlasCanvas.height = useTextureSize;
    roughnessCanvas.width = totalAtlasSize;
    roughnessCanvas.height = useTextureSize;
    metalnessCanvas.width = totalAtlasSize;
    metalnessCanvas.height = useTextureSize;

    for(let prop in textureAtlas) {
        let texture = textureAtlas[prop];

        if(texture.loading) {
            continue;
        }

        atlasContext.save();
        atlasContext.globalAlpha = texture.opacity;

        atlasContext.drawImage(texture.canvas,texture.idx * useTextureSize, 0);

        const drawX = texture.idx * useTextureSize;
        const roughnessShade = Math.round(texture.roughness * 255);
        const metalnessShade = Math.round(texture.metalness * 255);

        roughnessContext.fillStyle = "rgb(" + roughnessShade + ", " + roughnessShade + ", " + roughnessShade + ")";
        roughnessContext.fillRect(drawX, 0, useTextureSize, useTextureSize);

        metalnessContext.fillStyle = "rgb(" + metalnessShade + ", " + metalnessShade + ", " + metalnessShade + ")";
        metalnessContext.fillRect(drawX, 0, useTextureSize, useTextureSize);

        atlasContext.restore();
    }

    let data = atlasCanvas.toDataURL("image/png",1);
    let roughnessData = roughnessCanvas.toDataURL("image/png",1);
    let metalnessData = metalnessCanvas.toDataURL("image/png",1);

    let resolveMainReady, resolveRoughReady, resolveMetalReady;

    curAtlasReadyPromise = Promise.all([
        new Promise((resolve) => { resolveMainReady = resolve; }),
        new Promise((resolve) => { resolveRoughReady = resolve; }),
        new Promise((resolve) => { resolveMetalReady = resolve; })
    ]);

    curAtlasTexture = TEXTURE_LOADER.load(data, resolveMainReady, undefined, resolveMainReady);
    curAtlasTexture.magFilter = NearestFilter;
    curAtlasTexture.minFilter = NearestFilter;
    curAtlasTexture.colorSpace = USE_COLORSPACE;

    curAtlasRoughnessTexture = TEXTURE_LOADER.load(roughnessData, resolveRoughReady, undefined, resolveRoughReady);
    curAtlasRoughnessTexture.magFilter = NearestFilter;
    curAtlasRoughnessTexture.minFilter = NearestFilter;

    curAtlasMetalnessTexture = TEXTURE_LOADER.load(metalnessData, resolveMetalReady, undefined, resolveMetalReady);
    curAtlasMetalnessTexture.magFilter = NearestFilter;
    curAtlasMetalnessTexture.minFilter = NearestFilter;

    // just these options were working goodl for MC2, gotta figure
    // something otu
    let matOptions = {
        map: curAtlasTexture,
        roughnessMap: curAtlasRoughnessTexture,
        metalnessMap: curAtlasMetalnessTexture,
        roughness: 1,
        metalness: 0,
        dithering: false,
        premultipliedAlpha: false,
        wireframe: false,
        alphaTest: 0.1
    };

    if(useSimplifiedAtlas) {
        matOptions.alphaTest = 0;
    }

    matOptions.transparent = false;
    
    // Apply toy mode to atlas material
    if(globalToyModeEnabled) {
        // Keep a subtle glow for toy-mode chunk atlases.
        if(matOptions.map) {
            matOptions.emissive = new Color(0x111111); // Subtle glow
        }
        curAtlasMaterial = new MeshStandardMaterial(matOptions);
    } else {
        curAtlasMaterial = new MeshStandardMaterial(matOptions);
    }

    const waterMatOptions = {
        ...matOptions,
        transparent: true,
        depthWrite: false,
        alphaTest: 0
    };

    curAtlasWaterMaterial = new MeshStandardMaterial(waterMatOptions);

    // might have to loop though all chunks and reapply the material, or all objects?!
}

/**
 * Set the size of the instance based on the holder's dimensions.
 * @param {Scroll3dEngine} instance - The instance to set the size for.
 */
function setInstanceSize(instance) {

    let useWidth = instance.holder.offsetWidth;
    let useHeight = instance.holder.offsetHeight;

    if(instance.squaredUp) {
        if(useWidth > useHeight) {
            useWidth = useHeight;
        } else {
            useHeight = useWidth;
        }
    }

    if(instance.forceHeight != null && instance.forceWidth != null) {
        useWidth = instance.forceWidth;
        useHeight = instance.forceHeight;

    }

    let renderWidth = useWidth;
    let renderHeight = useHeight;

    renderWidth = Math.floor(renderWidth * instance.renderScale);
    renderHeight = Math.floor(renderHeight * instance.renderScale);

    // Adaptive pixel ratio for mobile performance
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const pixelRatio = isMobile ? Math.min(window.devicePixelRatio, 2) : window.devicePixelRatio;
    
    renderWidth = Math.floor(renderWidth * pixelRatio);
    renderHeight = Math.floor(renderHeight * pixelRatio);

    instance.lastWidth = renderWidth;
    instance.lastHeight = renderHeight;

    if(instance.canvas) {
        instance.canvas.width = renderWidth;
        instance.canvas.height = renderHeight;
    }

    instance.renderer.setPixelRatio(1);
    instance.renderer.setSize(renderWidth, renderHeight);

    // keep real-width line materials (LineMaterial/Line2) in sync with the new
    // drawing buffer size so border/line thickness stays correct after resize
    for(const m of instance.lineMaterials.values()) {
        if(m && m.resolution) {
            m.resolution.set(renderWidth, renderHeight);
        }
    }

    instance.camera.aspect = renderWidth / renderHeight;
    instance.camera.updateProjectionMatrix();

    // ortho camera is updated in updateFOVCamera

    instance.shouldRender = true;

    if(instance.postprocessor) {
        if(instance.postprocessor.composer) {
            instance.postprocessor.composer.setSize(renderWidth, renderHeight);
        }

        if(instance.postprocessor.bokeh) {
            instance.postprocessor.bokeh.setSize(renderWidth, renderHeight);
        }

        if(instance.postprocessor.tiltShift) {
            instance.postprocessor.tiltShift.uniforms.resolution.value.set(renderWidth, renderHeight);
            
            // Update blur amount to compensate for render scale changes
            const currentBlurAmount = instance.postprocessor.tiltShift.uniforms.blurAmount.value;
            const baseBlurAmount = currentBlurAmount / (instance.renderScale || 1);
            instance.postprocessor.tiltShift.uniforms.blurAmount.value = baseBlurAmount * instance.renderScale;
        }
    }

    if(instance.effectAnaglyph) {
        instance.effectAnaglyph.setSize(renderWidth, renderHeight);
    }

    if(instance.orientationRenderer) {
        instance.orientationRenderer.setSize(instance.orientationHolder.offsetWidth, instance.orientationHolder.offsetHeight);
        instance.orientationCamera.aspect = instance.orientationHolder.offsetWidth / instance.orientationHolder.offsetHeight;
        instance.orientationCamera.updateProjectionMatrix();
    }

    setHudCanvasPosition(instance);
    updateFOVCamera(instance);

    if(instance.canvas) {

        instance.effectiveScale = instance.canvas.width / instance.holder.offsetWidth;

        if(instance.forceHeight == null || instance.forceWidth == null) {
            instance.canvas.style.width = "100%";
            instance.canvas.style.height = "100%";
            instance.canvas.style.maxWidth = null;
        } else {
            instance.canvas.style.width = "100%";
            instance.canvas.style.maxWidth = instance.forceWidth + "px";
            instance.canvas.style.height = "auto";
        }
        
    }

    if(instance.touchOverlay) {
        instance.touchOverlay.width = instance.holder.offsetWidth;
        instance.touchOverlay.height = instance.holder.offsetHeight;
    }
    
}

/**
 * Initialize the instance with default settings.
 * @param {Scroll3dEngine} instance - The instance to initialize.
 */
function initInstance(instance) {

    ColorManagement.enabled = true;
    
    instance.scene = new Scene();

    instance.camera = new PerspectiveCamera(45, instance.holder.offsetWidth / instance.holder.offsetHeight, 0.005, 40000);
    instance.orthoCamera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 40000);

    instance.activeCamera = instance.camera;
    
    instance.centerObject = new Object3D();
    instance.centerObject.position.x = instance.centerPosition.x * 2;
    instance.centerObject.position.y = instance.centerPosition.z * 2;
    instance.centerObject.position.z = instance.centerPosition.y * 2;

    instance.scene.add(instance.centerObject);

    instance.setPlane(null);

    instance.vrCamHolder = new Group();
    instance.scene.add(instance.vrCamHolder);

    rebuildInstanceRenderer(instance);
    

    // Initialize our custom optimization system
    instance.vppModelCache = new Map();

    instance.vrCamHolder.position.set(
        instance.centerPosition.x + 20,
        instance.centerPosition.z + 30,
        instance.centerPosition.y + 50
    );
        
    instance.activeCamera.lookAt(
        instance.centerPosition.x,
        instance.centerPosition.z,
        instance.centerPosition.y
    );

    instance.holder.style.backgroundColor = "#000000";

    if(instance.holderBackground) {
        instance.holder.style.backgroundColor = instance.holderBackground;
    }

    instance.mouse = new Vector2();
    instance.raycaster = new Raycaster();

    if(instance.waterTextureUrl) {
        instance.waterTexture = TEXTURE_LOADER.load(instance.waterTextureUrl);
        instance.waterTexture.wrapS = instance.waterTexture.wrapT = RepeatWrapping; 
        instance.waterTexture.colorSpace = USE_COLORSPACE;
    } else {
        instance.waterTexture = null;
        instance.waterPlane = null;
    }

    if(instance.useAnaglyph) {
        instance.effectAnaglyph = new AnaglyphEffect(instance.renderer);
    }

    setInstanceLight(instance, "#ffffff");
    setInstanceSize(instance);
    setCameraPosition(instance);

    setTimeout(onResize, 150);

    setTimeout(function() {
        setInstanceSize(instance);
    }, 500);
}

/**
 * Initialize the world object based on its type.
 * @param {WorldObject} obj - The world object to initialize.
 */
function initWorldObject(obj) {
    if(obj.type == "bar") {
        initBarObject(obj);
    }

    if(obj.type == "fogofwar") {
        initFogObject(obj);
    }

    if(obj.type == "bm") {
        initBMObject(obj);
        return;
    }

    if(obj.type == "vpp") {
        initVPPObject(obj);
        return;
    }

    if(obj.type == "mesh") {
        finishInitMeshObject(obj);
        return;
    }

    if(obj.type == "instancecube") {
        initInstanceCube(obj);
    }

    if(obj.type == "cube") {
        initCubeObject(obj);
    }

    if(obj.type == "line") {
        initLineObject(obj);
    }

    if(obj.type == "text") {
        initTextObject(obj);
    }

    if(obj.type == "badge") {
        initBadgeObject(obj);
    }

    if(obj.type == "sprite") {
        initSpriteObject(obj);
        return;
    }

    if(obj.type == "fakelight") {
        initFakeLightObject(obj);
    }

    if(obj.type == "pointlight") {
        initPointLightObject(obj);
    }

    if(obj.type == "circle") {
        initCircleObject(obj);
    }

    obj.camGoal.position.set(obj.x * 2, obj.z * 2, obj.y * 2);
    obj.object.add(obj.camGoal);

    normalizeObjectPosition(obj);

    if(obj.mesh && obj.mesh.geometry) {
        obj.mesh.geometry.computeVertexNormals();
        obj.mesh.geometry.attributes.position.needsUpdate = true;
    }
}

function initBarObject(obj) {
    if(obj.progress > 0 && obj.progress < 1) {
        obj.progress = obj.progress * 100;
    }

    if(obj.progress > 100) {
        obj.progress = 100;
    }

    if(obj.progress < 0) {
        obj.progress = 0;
    }

    obj.custCanvas = document.createElement("canvas");
    obj.custContext = obj.custCanvas.getContext("2d");

    obj.custCanvas.height = 6;
    obj.custCanvas.width = 100;

    obj.barTexture = new CanvasTexture(obj.custCanvas);
    obj.barTexture.magFilter = NearestFilter;
    obj.barTexture.minFilter = NearestFilter;

    const material = new SpriteMaterial({
        map: obj.barTexture
    });

    const sprite = new Sprite(material);

    obj.object.add(sprite);

    updateProgressBarObject(obj);
}

function initFogObject(obj) {
    const color = new Color(obj.color);

    const r = Math.floor(color.r * 255);
    const g = Math.floor(color.g * 255);
    const b = Math.floor(color.b * 255);

    const exploredAlpha = Math.round(255 * (obj.exploredOpacity != undefined ? obj.exploredOpacity : 0.6));

    obj.fogColorRGB = { r: r, g: g, b: b };
    obj.fogExploredAlpha = exploredAlpha;

    const size = obj.width * obj.height;

    const data = new Uint8Array( 4 * size );

    // default every tile to fully opaque (unexplored) fog, then carve out known tiles below
    for(let i = 0; i < size; i++) {
        const idx = i * 4;

        data[idx + 0] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
    }

    applyFogTileStates(data, obj.width, obj.height, obj.tiles || [], exploredAlpha);
    blurFogAlpha(data, obj.width, obj.height, FOG_BLUR_PASSES);

    const texture = new DataTexture(data, obj.width, obj.height);
    texture.needsUpdate = true;

    texture.colorSpace = USE_COLORSPACE;

    texture.wrapS = ClampToEdgeWrapping;
    texture.wrapT = ClampToEdgeWrapping;

    texture.generateMipmaps = false;

    texture.magFilter = LinearFilter;
    texture.minFilter = LinearFilter;

    const geometry = new PlaneGeometry(obj.width * 2, obj.height * 2);

    const material = new MeshBasicMaterial({
        map: texture, 
        side: DoubleSide, 
        transparent: true, 
        depthWrite: false,
        depthTest: false,
        opacity: 1
    } );

    obj.mesh = new Mesh(geometry, material); 
    obj.mesh.renderOrder = 3;
    obj.object.add(obj.mesh);
}

// tiles is an array of {x, y, visible}: visible tiles are fully cleared (alpha 0),
// explored-but-not-visible tiles get exploredAlpha, anything absent stays as-is
// (initFogObject pre-fills opaque, updateFogObjectTiles re-fills opaque each call)
function applyFogTileStates(data, width, height, tiles, exploredAlpha) {
    for(let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];

        if(tile.x < 0 || tile.x >= width || tile.y < 0 || tile.y >= height) {
            continue;
        }

        const idx = (tile.y * width + tile.x) * 4;

        data[idx + 3] = tile.visible ? 0 : exploredAlpha;
    }
}

// simple separable-ish box blur restricted to the alpha channel, softening the hard
// tile-grid edges of the fog so explored/visible boundaries look like soft clouds
function blurFogAlpha(data, width, height, passes) {
    if(!passes || passes < 1) {
        return;
    }

    const size = width * height;

    for(let p = 0; p < passes; p++) {
        const src = new Uint8ClampedArray(size);

        for(let i = 0; i < size; i++) {
            src[i] = data[i * 4 + 3];
        }

        for(let y = 0; y < height; y++) {
            for(let x = 0; x < width; x++) {
                let total = 0;
                let count = 0;

                for(let dy = -1; dy <= 1; dy++) {
                    const ny = y + dy;

                    if(ny < 0 || ny >= height) {
                        continue;
                    }

                    for(let dx = -1; dx <= 1; dx++) {
                        const nx = x + dx;

                        if(nx < 0 || nx >= width) {
                            continue;
                        }

                        total += src[ny * width + nx];
                        count++;
                    }
                }

                data[(y * width + x) * 4 + 3] = Math.round(total / count);
            }
        }
    }
}

// live-refresh an existing fogofwar object's known tiles without rebuilding its mesh/geometry
function updateFogObjectTiles(obj, tiles) {
    if(!obj.mesh || !obj.mesh.material || !obj.mesh.material.map) {
        return;
    }

    const texture = obj.mesh.material.map;
    const data = texture.image.data;

    const color = obj.fogColorRGB || { r: 0, g: 0, b: 0 };
    const exploredAlpha = obj.fogExploredAlpha != undefined ? obj.fogExploredAlpha : 153;

    const size = obj.width * obj.height;

    for(let i = 0; i < size; i++) {
        const idx = i * 4;

        data[idx + 0] = color.r;
        data[idx + 1] = color.g;
        data[idx + 2] = color.b;
        data[idx + 3] = 255;
    }

    obj.tiles = tiles || [];

    applyFogTileStates(data, obj.width, obj.height, obj.tiles, exploredAlpha);
    blurFogAlpha(data, obj.width, obj.height, FOG_BLUR_PASSES);

    texture.needsUpdate = true;
}

/**
 * Initialize the VPP object based on its properties.
 * @param {WorldObject} obj - The world object to initialize.
 */
function initBMObject(obj) {

    if(!obj.src) {
        console.warn("BM object without src, skipping initialization", obj);
        return;
    }


    const src = obj.src;

    const loadOpts = {};

    if(src.script && src.id) {
        loadOpts.json = src;
    } else {
        loadOpts.url = src;
    }

    if(obj.variables) {
        loadOpts.variables = obj.variables;
    }

    // An instanced object never draws its own meshes, so it borrows the cached model
    // instead of cloning it; see attachSharedBMInstance.
    if(obj.bmInstanceRequested) {
        loadOpts.shared = true;
    }

    bmLoader.load(loadOpts, function(model) {
        if(obj.isDisposed || !model) {
            return;
        }

        if(obj.bmInstanceRequested && attachSharedBMInstance(obj, model)) {
            return;
        }

        const mesh = obj.bmInstanceRequested ? model.clone() : model;

        if(!mesh) {
            return;
        }

        obj.type = "mesh";
        obj.subType = "bm";
        obj.mesh = mesh;


        finishInitMeshObject(obj);

        refreshObjectLoopMembership(obj);

        if(obj.bmInstanceRequested) {
            if(attachBMInstance(obj)) {
                return;
            }

            obj.object.frustumCulled = true;
            obj.instance.scene.add(obj.object);
        }

        initVPPLightsAndEmitters(obj);
        removeObjFromHittest(obj.instance, obj);

        if(!obj.notHittable) {
            addObjToHittest(obj.instance, obj, 0);
        }
    });

}

/*
 * Static bm instancing.
 *
 * A bm model is a Group of several meshes, so every placed copy costs one draw call per
 * part plus a handful of scene-graph nodes that three.js re-walks every frame. For
 * scenery placed by the thousand (trees, track, buildings) that dominates the frame.
 * Objects added with `instanced: true` are instead drawn by one InstancedMesh per
 * (model variant, part, spatial cell). Each object keeps its own detached Object3D
 * hierarchy purely to compose its matrices, so positioning is identical to the
 * standalone path. Animated models, models carrying lights/sprites/lines/points or
 * custom shaders, hittable objects and toy mode fall back to the standalone path.
 */
const BM_INSTANCE_INITIAL_CAPACITY = 16;

// Cells keep frustum culling meaningful; a batch spanning the world would never be culled.
const BM_INSTANCE_CELL_CHUNKS = 2;

function isVisibleWithin(child, root) {
    for(let node = child; node && node !== root; node = node.parent) {
        if(!node.visible) {
            return false;
        }
    }

    return root.visible;
}

function collectBMInstanceParts(mesh) {
    const parts = [];
    let eligible = true;

    mesh.traverse(function(child) {
        if(!eligible) {
            return;
        }

        if(child.isLight || child.isSprite || child.isLine || child.isPoints || child.isSkinnedMesh || child.isInstancedMesh || child.isBatchedMesh) {
            eligible = false;
            return;
        }

        if(!child.isMesh) {
            return;
        }

        const materials = Array.isArray(child.material) ? child.material : [child.material];

        for(let i = 0; i < materials.length; i++) {
            if(!materials[i] || materials[i].isShaderMaterial) {
                eligible = false;
                return;
            }
        }

        if(isVisibleWithin(child, mesh)) {
            parts.push(child);
        }
    });

    return (eligible && parts.length > 0) ? parts : null;
}

function bmInstanceKey(obj) {
    const cell = Math.max(1, (obj.instance.chunkSize || 16) * BM_INSTANCE_CELL_CHUNKS);

    return obj.mesh.bmDat.cacheKey + "|" + Math.floor(obj.x / cell) + ":" + Math.floor(obj.y / cell);
}

function createBMInstancedMesh(instance, source, capacity) {
    const im = new InstancedMesh(source.geometry, source.material, capacity);

    im.count = 0;
    im.castShadow = source.castShadow;
    im.receiveShadow = source.receiveShadow;
    im.renderOrder = source.renderOrder;
    im.matrixAutoUpdate = false;
    im.userData.preserveMaterial = true;
    im.instanceMatrix.setUsage(DynamicDrawUsage);

    instance.scene.add(im);

    return im;
}

function growBMInstanceBatch(instance, batch) {
    const capacity = batch.capacity * 2;

    for(let p = 0; p < batch.parts.length; p++) {
        const old = batch.parts[p];
        const im = createBMInstancedMesh(instance, old, capacity);

        im.instanceMatrix.array.set(old.instanceMatrix.array);
        im.count = old.count;

        instance.scene.remove(old);
        old.dispose();

        batch.parts[p] = im;
    }

    batch.capacity = capacity;
}

function writeBMInstanceSlot(obj) {
    const batch = obj.bmBatch;

    // obj.object is never parented, so this composes the object's own transform chain
    obj.object.updateMatrixWorld(true);

    for(let p = 0; p < batch.parts.length; p++) {
        const im = batch.parts[p];

        if(obj.bmShared) {
            bmSlotMatrix.multiplyMatrices(obj.mesh.matrixWorld, obj.bmParts[p].matrix);
            im.setMatrixAt(obj.bmSlot, bmSlotMatrix);
        } else {
            im.setMatrixAt(obj.bmSlot, obj.bmParts[p].matrixWorld);
        }

        im.instanceMatrix.needsUpdate = true;
        im.boundingSphere = null;
    }
}

function addToBMInstanceBatch(obj) {
    const instance = obj.instance;
    const key = bmInstanceKey(obj);

    if(!instance.bmBatches) {
        instance.bmBatches = new Map();
    }

    let batch = instance.bmBatches.get(key);

    if(!batch) {
        batch = {
            key: key,
            count: 0,
            capacity: BM_INSTANCE_INITIAL_CAPACITY,
            objects: [],
            parts: []
        };

        for(let p = 0; p < obj.bmParts.length; p++) {
            batch.parts.push(createBMInstancedMesh(instance, obj.bmParts[p], batch.capacity));
        }

        instance.bmBatches.set(key, batch);
    } else if(batch.parts.length != obj.bmParts.length) {
        return false;
    }

    if(batch.count >= batch.capacity) {
        growBMInstanceBatch(instance, batch);
    }

    obj.bmBatch = batch;
    obj.bmSlot = batch.count;

    batch.objects[batch.count] = obj;
    batch.count++;

    for(let p = 0; p < batch.parts.length; p++) {
        batch.parts[p].count = batch.count;
    }

    writeBMInstanceSlot(obj);

    return true;
}

function removeFromBMInstanceBatch(obj) {
    const batch = obj ? obj.bmBatch : null;

    if(!batch) {
        return;
    }

    const instance = obj.instance;
    const slot = obj.bmSlot;
    const last = batch.count - 1;

    if(slot != last) {
        const moved = batch.objects[last];

        batch.objects[slot] = moved;
        moved.bmSlot = slot;

        for(let p = 0; p < batch.parts.length; p++) {
            batch.parts[p].instanceMatrix.array.copyWithin(slot * 16, last * 16, last * 16 + 16);
        }
    }

    batch.objects.length = last;
    batch.count = last;

    for(let p = 0; p < batch.parts.length; p++) {
        const im = batch.parts[p];

        im.count = last;
        im.instanceMatrix.needsUpdate = true;
        im.boundingSphere = null;
    }

    obj.bmBatch = null;
    obj.bmSlot = -1;

    if(batch.count == 0) {
        for(let p = 0; p < batch.parts.length; p++) {
            instance.scene.remove(batch.parts[p]);
            batch.parts[p].dispose();
        }

        instance.bmBatches.delete(batch.key);
    }
}

function disposeBMInstanceBatches(instance) {
    if(!instance.bmBatches) {
        return;
    }

    instance.bmBatches.forEach(function(batch) {
        for(let p = 0; p < batch.parts.length; p++) {
            instance.scene.remove(batch.parts[p]);
            batch.parts[p].dispose();
        }

        for(let i = 0; i < batch.count; i++) {
            batch.objects[i].bmBatch = null;
            batch.objects[i].bmSlot = -1;
        }
    });

    instance.bmBatches.clear();
}

/**
 * Move a freshly loaded bm object into its instanced batch. Returns false when the
 * model cannot be instanced, leaving the caller to use the standalone path.
 */
function attachBMInstance(obj) {
    const instance = obj.instance;
    const mesh = obj.mesh;

    if(!instance || !mesh || !mesh.bmDat || !mesh.bmDat.cacheKey) {
        return false;
    }

    if(!obj.notHittable || instance.toyModeEnabled) {
        return false;
    }

    if(mesh.bmDat.animations && Object.keys(mesh.bmDat.animations).length > 0) {
        return false;
    }

    const parts = collectBMInstanceParts(mesh);

    if(!parts) {
        return false;
    }

    obj.bmParts = parts;

    if(!addToBMInstanceBatch(obj)) {
        obj.bmParts = null;
        return false;
    }

    return true;
}

function refreshBMInstance(obj) {
    if(bmInstanceKey(obj) == obj.bmBatch.key) {
        writeBMInstanceSlot(obj);
        return;
    }

    removeFromBMInstanceBatch(obj);

    if(!addToBMInstanceBatch(obj)) {
        obj.bmParts = null;

        // A borrowed model has no meshes of its own to draw standalone, so take a clone.
        if(obj.bmShared) {
            const clone = obj.bmShared.template.clone();

            obj.object.remove(obj.mesh);
            obj.bmShared = null;
            obj.mesh = clone;

            finishInitMeshObject(obj);
        }

        obj.object.frustumCulled = true;
        obj.instance.scene.add(obj.object);
    }
}

const bmSlotMatrix = new Matrix4();

// cached model -> its instancing description, or null when it cannot be instanced
const bmSharedTemplates = new WeakMap();

/**
 * What every instanced copy of a cached model needs, worked out once per model: its
 * drawable parts, each part's matrix relative to the model root, its unscaled size, and
 * the shadow flags finishInitMeshObject would give each part.
 */
function getBMSharedTemplate(template) {
    let shared = bmSharedTemplates.get(template);

    if(shared !== undefined) {
        return shared;
    }

    shared = null;

    const bmDat = template.bmDat;
    const animated = bmDat && bmDat.animations && Object.keys(bmDat.animations).length > 0;
    const parts = (bmDat && bmDat.cacheKey && !animated) ? collectBMInstanceParts(template) : null;

    if(parts) {
        template.updateMatrixWorld(true);

        const rootInverse = new Matrix4().copy(template.matrixWorld).invert();
        const size = new Vector3();

        new Box3().setFromObject(template).getSize(size);

        const modelRadius = size.length() / 2;

        shared = {
            template: template,
            cacheKey: bmDat.cacheKey,
            size: size,
            parts: parts.map(function(part) {
                if(!part.geometry.boundingSphere) {
                    part.geometry.computeBoundingSphere();
                }

                const sphere = part.geometry.boundingSphere;
                const partScale = Math.max(part.scale.x, part.scale.y, part.scale.z);
                const partRadius = sphere ? sphere.radius * partScale : modelRadius;
                const casts = partRadius >= modelRadius * BM_SHADOW_MIN_RATIO;

                return {
                    geometry: part.geometry,
                    material: part.material,
                    castShadow: casts,
                    receiveShadow: casts,
                    renderOrder: part.renderOrder,
                    matrix: new Matrix4().multiplyMatrices(rootInverse, part.matrixWorld)
                };
            })
        };
    }

    bmSharedTemplates.set(template, shared);

    return shared;
}

/**
 * Instance a bm object straight from the loader's cached model, without cloning it.
 * An empty stand-in sits where the clone would have been, so placement and rotation
 * compose exactly as on the cloned path. Returns false, leaving the object untouched,
 * when the model or the object cannot be instanced.
 */
function attachSharedBMInstance(obj, template) {
    const instance = obj.instance;

    if(!instance || !obj.notHittable || instance.toyModeEnabled) {
        return false;
    }

    const shared = getBMSharedTemplate(template);

    if(!shared) {
        return false;
    }

    const standIn = new Object3D();

    standIn.bmDat = { cacheKey: shared.cacheKey, animations: {} };
    standIn.scale.set(obj.scale, obj.scale, obj.scale);

    obj.type = "mesh";
    obj.subType = "bm";
    obj.mesh = standIn;
    obj.bmShared = shared;
    obj.bmParts = shared.parts;

    setMeshObjectBounds(obj, shared.size.clone().multiplyScalar(obj.scale));

    obj.object.add(standIn);
    normalizeObjectPosition(obj);

    if(!addToBMInstanceBatch(obj)) {
        obj.object.remove(standIn);
        obj.type = "bm";
        obj.subType = null;
        obj.mesh = null;
        obj.bmShared = null;
        obj.bmParts = null;
        return false;
    }

    refreshObjectLoopMembership(obj);

    return true;
}

/**
 * Toggle a single instanced (or still-loading) VPP object between its normal
 * InstancedMesh batch and a standalone translucent "ghost" mesh. This avoids
 * spinning up a whole new InstancedMesh (and its ~250k instance capacity
 * buffers) just to make one item semi-transparent, and does not allocate any
 * new geometry - the ghost mesh reuses the same BufferGeometry and a cached,
 * shared material clone from the VPP loader's material cache.
 * @param {Scroll3D} instance
 * @param {WorldObject} object
 * @param {number} opacity
 */
function setVPPObjectGhostOpacity(instance, object, opacity) {
    const hold = object.instanceParentId ? instance.vppInstances[object.instanceParentId] : null;

    object.opacity = opacity;

    if(opacity == 1) {
        if(object.ghostMesh) {
            instance.scene.remove(object.ghostMesh);
            object.ghostMesh = null;
        }

        if(hold && hold.items.indexOf(object.id) == -1) {
            hold.items.push(object.id);
            hold.changed = true;
        }

        return;
    }

    if(hold && hold.items.indexOf(object.id) > -1) {
        removeFromArray(hold.items, object.id);
        hold.changed = true;
    }

    if(!hold || !hold.rawMesh) {
        // model hasn't finished loading yet, nothing to ghost yet
        return;
    }

    const ghostMaterial = vppLoader.getCachedMaterial(hold.rawMesh.material, opacity);

    if(!object.ghostMesh) {
        object.ghostMesh = new Mesh(hold.rawMesh.geometry, ghostMaterial);
        object.ghostMesh.matrixAutoUpdate = false;
        object.ghostMesh.castShadow = false;
        object.ghostMesh.receiveShadow = false;

        instance.scene.add(object.ghostMesh);
    } else {
        object.ghostMesh.material = ghostMaterial;
    }

    object.ghostMesh.matrix.copy(object.object.matrix);
    object.ghostMesh.matrixWorldNeedsUpdate = true;
}

/**
 * Initialize the VPP object based on its properties.
 * @param {WorldObject} obj - The world object to initialize.
 */
function initVPPObject(obj) {
    let path = null;
    let data = null;

    let meshName = "";

    if(obj.vppData) {
        data = obj.vppData;

        if(!data.id) {
            return;
        }

        meshName += "vpp." + data.id;
    }

    if(obj.vppPath) {
        data = null;
        meshName = "";
        path = obj.vppPath;

        meshName += "vpp." + path;
    }

    if(obj.file) {
        obj.vppPath = obj.file;

        data = null;
        meshName = "";
        path = obj.file;

        meshName += "vpp." + path;
    }

    if(!data && !path) {
        return;
    }

    if(obj.color) {
        meshName += ".col." + obj.color;
    }

    if(obj.color2) {
        meshName += ".col2." + obj.color2;
    }

    if(obj.opacity != 1) {
        meshName += ".op." + obj.opacity;
    }

    if(obj.basicMat) {
        meshName += ".bm";
    }

    if(obj.instance && obj.instance.vppInstances[meshName] && !blockVPPMeshIds[meshName] && !obj.blockInstancing) {

        obj.instanceParentId = meshName;
        
        obj.type = "vppInstanceItem";

        const instanceHolder = obj.instance.vppInstances[meshName];

        instanceHolder.changed = true;
        instanceHolder.items.push(obj.id);

        if(instanceHolder.size) {

            const size = instanceHolder.size;

            if(obj.isSymmetrical) {
                obj.width = Math.ceil(size.x / 2);
                obj.height = Math.ceil(size.z / 2);
    
                //for vpp, normalize w and h
            
                if(obj.width > obj.height) {
                    obj.height = obj.width;
                }
    
                if(obj.height > obj.width) {
                    obj.width = obj.height;
                }
            } else {
    
                obj.width = size.x / 2;
                obj.height = size.z / 2;
            }
    
            obj.width *= obj.scale;
            obj.height *= obj.scale;
        }

        obj.vppMeshNameRef = meshName;

        initVPPLightsAndEmitters(obj);

    } else {
        obj.type = "loading";

        if(!blockVPPMeshIds[meshName] && !obj.blockInstancing) {
            obj.instance.vppInstances[meshName] = {
                changed: true,
                items: [],
                loading: true,
                rawMesh: null,
                needsSetup: true,
                mesh: null,
                box: null,
                size: null,
                id: meshName
            };
        }
        
        const instanceHolder = obj.instance.vppInstances[meshName];

        // lights false for now
        // might add manually idk

        obj.vppMeshNameRef = meshName;

        const opts = {
            obj: data,
            path: path,
            color: obj.color,
            color2: obj.color2,
            scale: obj.instance.vppRatio,
            opacity: obj.opacity,
            useBasic: obj.basicMat,
            useLights: false,
            cacheKey: meshName + ".sc." + obj.instance.vppRatio
        };

        vppLoader.load(opts, function(mesh) {

            if(!mesh) {
                return;
            }

            if(obj.blockInstancing && obj.isDisposed) {
                return;
            }

            if(!obj.blockInstancing && obj.instance.vppInstances[meshName] !== instanceHolder) {
                return;
            }

            if(mesh.lights) {
                vppLightsRef[meshName] = mesh.lights;
            }

            if(mesh.emitters) {
                vppEmittersRef[meshName] = mesh.emitters;
            }

            if((mesh.type && mesh.type == "Group") || obj.blockInstancing) {

                if(obj.blockInstancing || blockVPPMeshIds[meshName]) {

                    if(obj.mesh) {
                        return;
                    }

                    obj.type = "mesh";
                    obj.subType = "vpp";
                    obj.mesh = mesh;

                    finishInitMeshObject(obj);
                    initVPPLightsAndEmitters(obj);
                    removeObjFromHittest(obj.instance, obj);

                    if(!obj.notHittable) {
                        addObjToHittest(obj.instance, obj, 0);
                    }

                    return;
                }

                if(mesh.children.length > 1) {
                    delete obj.instance.vppInstances[meshName];
                    blockVPPMeshIds[meshName] = true;

                    if(instanceHolder) {
                        for(let i = 0; i < instanceHolder.items.length; i++) {
                            const itemId = instanceHolder.items[i];

                            if(itemId == obj.id) {
                                continue;
                            }

                            const altItem = obj.instance.objects[itemId];

                            if(altItem && !altItem.mesh) {
                                console.log("handle a lost item!");
                            }
                        }
                    }

                    obj.type = "mesh";
                    obj.subType = "vpp";
                    obj.mesh = mesh;

                    finishInitMeshObject(obj);
                    initVPPLightsAndEmitters(obj);

                    return;
                }

                mesh = mesh.children[0];
            }

            if(!instanceHolder) {
                console.log("no instance holder!");
                return;
            }

            obj.instanceParentId = meshName;

            if(!obj.isDisposed && obj.instance.objects[obj.id] === obj) {
                instanceHolder.items.push(obj.id);
                initVPPLightsAndEmitters(obj);
            }

            instanceHolder.loading = false;
            instanceHolder.changed = true;
            instanceHolder.rawMesh = mesh;
        });
    }
}

function initInstanceCube(obj) {

    let material = null;
    let transparent = false;

    if(obj.opacity < 1) {
        transparent = true;
    }

    if(obj.basicMat) {
        material = new MeshBasicMaterial({
            opacity: obj.opacity,
            transparent: transparent
        });
    }

    if(obj.metal) {
        material = new MeshStandardMaterial({
            roughness: 0.8,
            metalness: 0.8,
            opacity: obj.opacity,
            transparent: transparent
        });
    }

    if(!material) {
        material = new MeshLambertMaterial({
            opacity: obj.opacity,
            transparent: transparent
        });
    }


    obj.mesh = new InstancedMesh(getCubeGeometry(obj.width, obj.height), material, obj.instanceCount);

    obj.mesh.count = obj.instancePositions.length;

    if(!obj.isDisposed) {
        obj.scene.add(obj.mesh);
    }
    
    normalizeObjectPosition(obj);
}

function initCubeObject(obj) {
    let env = null;

    if(obj.metal && obj.scene) {
        env = obj.scene.environment;
    }

    const useGeo = getCubeGeometry(obj.width, obj.height);

    obj.mesh = new Mesh(useGeo, getMaterial(obj.color, obj.opacity, obj.texture, obj.basicMat, obj.emissive, obj.metal, env, obj.height));
    
    obj.mesh.castShadow = true;
    obj.mesh.receiveShadow = true;

    obj.object.add(obj.mesh);
}

function initLineObject(obj) {

    if(obj.points.length > 0) {
        const instance = obj.instance;
        const geometry = buildLineSegmentsGeometry(obj.points);

        const res = (instance && instance.lastWidth)
            ? { x: instance.lastWidth, y: instance.lastHeight }
            : { x: window.innerWidth, y: window.innerHeight };

        const mat = getLineMaterial(instance, obj.color, obj.width, obj.dashed, res, obj.outline ? "over" : null);

        // track the material so its resolution can be kept in sync on resize
        obj.lineMaterial = mat;

        obj.mesh = new LineSegments2(geometry, mat);
        obj.mesh.userData.preserveMaterial = true;
        obj.mesh.computeLineDistances();
        obj.object.add(obj.mesh);

        // optional outline: the same line drawn wider underneath in a second color.
        // Same geometry means the same dash distances, so the outline hugs the line
        // exactly and the dash gaps stay transparent instead of showing a solid bar
        if(obj.outline) {
            const outlineMat = getLineMaterial(instance, obj.outline, obj.outlineWidth || (obj.width * 2), obj.dashed, res, "under");

            obj.outlineMesh = new LineSegments2(geometry, outlineMat);
            obj.outlineMesh.userData.preserveMaterial = true;
            obj.outlineMesh.computeLineDistances();
            obj.object.add(obj.outlineMesh);
        }

        if(obj.renderOrder != undefined) {
            obj.mesh.renderOrder = obj.renderOrder;

            if(obj.outlineMesh) {
                obj.outlineMesh.renderOrder = obj.renderOrder;
            }
        }

        if(obj.depthTest === false) {
            obj.mesh.material.depthTest = false;

            if(obj.outlineMesh) {
                obj.outlineMesh.material.depthTest = false;
            }
        }

        const heartShape = new Shape();

        for(let i = 0; i < obj.points.length; i++) {
            const point = obj.points[i];

            if(i == 0) {
                heartShape.moveTo(point.x * 2, point.y * 2);
            } else {
                heartShape.lineTo(point.x * 2, point.y * 2);
            }
        }

        if(obj.rawTiles && obj.fillRef) {

            const useZ = (obj.rawZ * 2);

            const rGeo = new BufferGeometry();
            const rawVert = [];

            for(let i = 0; i < obj.rawTiles.length; i++) {
                const tile = obj.rawTiles[i];

                rawVert.push(tile.x * 2);
                
                rawVert.push(useZ);
                rawVert.push(tile.y * 2);

                rawVert.push((tile.x + 1) * 2);
                
                rawVert.push(useZ);
                rawVert.push(tile.y * 2);

                rawVert.push((tile.x + 1) * 2);
                
                rawVert.push(useZ);
                rawVert.push((tile.y + 1) * 2);


                rawVert.push((tile.x + 1) * 2);
                
                rawVert.push(useZ);
                rawVert.push((tile.y + 1) * 2);

                rawVert.push(tile.x * 2);
                
                rawVert.push(useZ);
                rawVert.push((tile.y + 1) * 2);

                rawVert.push(tile.x * 2);
                
                rawVert.push(useZ);
                rawVert.push(tile.y * 2);
            }

            const vertices = new Float32Array(rawVert);

            rGeo.setAttribute("position", new BufferAttribute( vertices, 3  ));

            // depthWrite must stay off and renderOrder must sit above the terrain (0)
            // and overlay (1) chunks - the fill hovers just over translucent water, and
            // if the two transparent surfaces are left to sort themselves against each
            // other, whichever loses the depth race vanishes where they overlap
            const fillKey = "linefill." + obj.color + "." + obj.fillRef;
            let rMat = instance.lineMaterials.get(fillKey);
            if(!rMat) {
                rMat = new MeshBasicMaterial( { color: obj.color, side: DoubleSide, transparent: true, opacity: obj.fillRef, depthWrite: false } );
                instance.lineMaterials.set(fillKey, rMat);
            }
            const rmesh = new Mesh(rGeo, rMat );
            rmesh.userData.preserveMaterial = true;
            rmesh.renderOrder = 2;

            obj.object.add(rmesh);
        }
    }
}

function initTextObject(obj) {
    obj.notHittable = true;

    obj.mesh = text2D(obj.text, {
        color: obj.color,
        radius: 128,
        bars: obj.bars
    });

    obj.object.add(obj.mesh);
}

// Generic billboard sprite built from a caller-supplied canvas - lets the game
// layer draw whatever custom label/badge content it wants without this engine
// needing to know anything about it.
function initBadgeObject(obj) {
    obj.mesh = createBadgeSprite(obj.canvas, obj.badgeScale);
    obj.object.add(obj.mesh);
}

function createBadgeSprite(canvas, scale) {
    const texture = new Texture(canvas);
    texture.needsUpdate = true;
    texture.colorSpace = USE_COLORSPACE;

    texture.magFilter = LinearFilter;
    texture.minFilter = LinearFilter;

    const spriteMaterial = new SpriteMaterial({
        map: texture,
        depthWrite: false,
        depthTest: false,
        transparent: true
    });

    const sprite = new Sprite(spriteMaterial);
    const aspect = canvas.width / canvas.height;

    sprite.scale.set(scale * aspect, scale, 1);
    sprite.renderOrder = 999;

    return sprite;
}

function isSpriteSheetObject(obj) {
    return obj && obj.type == "sprite" && (obj.frameColumns > 1 || obj.frameRows > 1);
}

function normalizeSpriteFrame(obj, frame) {
    const total = Math.max(1, obj.frameColumns * obj.frameRows);
    let value = Math.floor(Number(frame) || 0);

    value = value % total;

    if(value < 0) {
        value += total;
    }

    return value;
}

function applySpriteFrameToTexture(texture, columns, rows, frame) {
    if(!texture) {
        return;
    }

    const total = columns * rows;
    let value = Math.floor(Number(frame) || 0) % total;

    if(value < 0) {
        value += total;
    }

    const column = value % columns;
    const row = Math.floor(value / columns);

    texture.repeat.set(1 / columns, 1 / rows);
    texture.offset.set(column / columns, 1 - ((row + 1) / rows));
}

function createSpriteFrameTexture(baseTexture, columns, rows, frame) {
    const texture = new Texture();

    texture.source = baseTexture.source;
    texture.mipmaps = baseTexture.mipmaps.slice(0);
    texture.mapping = baseTexture.mapping;
    texture.channel = baseTexture.channel;
    texture.wrapS = baseTexture.wrapS;
    texture.wrapT = baseTexture.wrapT;
    texture.magFilter = baseTexture.magFilter;
    texture.minFilter = baseTexture.minFilter;
    texture.anisotropy = baseTexture.anisotropy;
    texture.format = baseTexture.format;
    texture.internalFormat = baseTexture.internalFormat;
    texture.type = baseTexture.type;
    texture.normalized = baseTexture.normalized;
    texture.generateMipmaps = baseTexture.generateMipmaps;
    texture.mipmapsAutoUpdate = baseTexture.mipmapsAutoUpdate;
    texture.premultiplyAlpha = baseTexture.premultiplyAlpha;
    texture.flipY = baseTexture.flipY;
    texture.unpackAlignment = baseTexture.unpackAlignment;
    texture.colorSpace = baseTexture.colorSpace;
    texture.version = 1;

    applySpriteFrameToTexture(texture, columns, rows, frame);

    return texture;
}

function createSpriteSheetMaterial(baseTexture, opacity, columns, rows, frame) {
    const matOptions = {
        map: createSpriteFrameTexture(baseTexture, columns, rows, frame),
        depthWrite: true,
        transparent: true
    };

    if(opacity != 1) {
        matOptions.opacity = opacity;
    }

    return new SpriteMaterial(matOptions);
}

function setupSpriteObjectMesh(obj, spriteMaterial) {
    if(!obj.mesh) {
        obj.mesh = new Sprite(spriteMaterial);

        if(obj.scale != 1) {
            obj.mesh.scale.set((obj.width / obj.height) * obj.scale, obj.scale, obj.scale);
        }

        obj.object.add(obj.mesh);

        normalizeObjectPosition(obj);

        if(obj.instance && !obj.notHittable) {
            addObjToHittest(obj.instance, obj, 0);
        }
    } else {
        obj.mesh.material = spriteMaterial;
    }
}

function initSpriteObject(obj) {
    if(isSpriteSheetObject(obj)) {
        obj.frame = normalizeSpriteFrame(obj, obj.frame);

        getSpriteTexture(obj.src, function(baseTexture) {
            if(obj.isDisposed) {
                return;
            }

            obj.spriteSheetSource = baseTexture;
            obj.spriteSheetOwned = true;

            setupSpriteObjectMesh(obj, createSpriteSheetMaterial(baseTexture, obj.opacity, obj.frameColumns, obj.frameRows, obj.frame));
        });

        return;
    }

    const sGeoName = obj.width + "x" + obj.height;

    let geometry = null;

    if(commonSpriteGeos[sGeoName]) {
        geometry = commonSpriteGeos[sGeoName];
    } else {
        geometry = new PlaneGeometry(obj.width * 2, obj.height * 2);
        commonSpriteGeos[sGeoName] = geometry;
    }

    getSpriteMaterial(obj.src, obj.opacity, obj.color, function(spriteMaterial) {
        if(obj.isDisposed) {
            return;
        }

        setupSpriteObjectMesh(obj, spriteMaterial);
    });
}


function initFakeLightObject(obj) {

    obj.radius = obj.radius * 2;

    
    let geometry = null;

    if(commonSpriteGeos[obj.radius]) {
        geometry = commonSpriteGeos[obj.radius];
    } else {
        geometry = new PlaneGeometry(obj.radius, obj.radius);
        commonSpriteGeos[obj.radius] = geometry;
    }

    let blending = AdditiveBlending;

    if(obj.shadow) {
        blending = NormalBlending;
    }

    let tx = getRadialTexture(obj.color, "transparent");

    if(obj.intensity > 1) {
        obj.mesh = new Group();

        for(let i = 0; i < obj.intensity; i++) {
            let spriteMaterial = new SpriteMaterial({
                map: tx, 
                blending: blending, 
                transparent: true
            });

            let spr = new Sprite(spriteMaterial);
            spr.scale.set(obj.radius, obj.radius, obj.radius);
            spr.geometry.attributes.position.needsUpdate = true;
            obj.mesh.add(spr);
        }


        obj.object.add(obj.mesh);
    } else {
        let spriteMaterial = new SpriteMaterial({
            map: tx, 
            blending: blending, 
            transparent: true
        });

        obj.mesh = new Sprite(spriteMaterial);
        obj.mesh.scale.set(obj.radius, obj.radius, obj.radius);
        obj.mesh.geometry.attributes.position.needsUpdate = true;
        obj.object.add(obj.mesh);
    }

    applyNightOnlyLightObjectState(obj);
}

function initPointLightObject(obj) {
    obj.notHittable = true;

    obj.radius = obj.radius * 2;

    const pl = new PointLight(obj.color, obj.intensity, obj.radius);

    if(obj.shadow) {
        pl.castShadow = true;
    }

    obj.object.add(pl);

    applyNightOnlyLightObjectState(obj);
}

function initCircleObject(obj) {
    obj.width = obj.radius;
    obj.height = obj.radius;

    let geo = null;

    if(commonCircleGeos[obj.radius.toString()]) {
        geo = commonCircleGeos[obj.radius.toString()];
    } else {
        geo = new CircleGeometry(obj.radius * 2, 32);
        commonCircleGeos[obj.radius.toString()] = geo;
    }

    if(geo) {
        const material = new MeshBasicMaterial({ 
            color: obj.color
        });
        const circle = new Mesh(geo, material);

        circle.rotation.set(MathUtils.degToRad(-90),0,0);

        obj.object.add(circle);
    }
}

function addObjToHittest(instance, obj, retryCount = 0) {

    // A removed object can still have a retry timer in flight. Never let that
    // timer put its disposed mesh back into the hit-test list; a stale mesh
    // swallows clicks and resolves to no object.
    if(obj.isDisposed || obj.notHittable) {
        return;
    }

    if(!obj.mesh) {
        if(retryCount < 8 && !obj.isDisposed) {
            setTimeout(function() {
                addObjToHittest(instance, obj, retryCount + 1);
            },1000);
        }

        return;
    }

    if(instance.hitTestObjects.indexOf(obj.mesh) > -1) {
        return;
    }

    obj.mesh.s3dob = obj.id;

    instance.hitTestObjects.push(obj.mesh);
}

function removeHittestValue(instance, value) {
    if(!value) {
        return;
    }

    let index = instance.hitTestObjects.indexOf(value);

    while(index > -1) {
        instance.hitTestObjects.splice(index, 1);
        index = instance.hitTestObjects.indexOf(value);
    }
}

function removeObjFromHittest(instance, obj) {
    if(obj) {
        if(obj.mesh && obj.mesh.children && obj.mesh.children.length > 0) {
            for(let i = 0; i < obj.mesh.children.length; i++) {
                const child = obj.mesh.children[i];

                removeHittestValue(instance, child);
            }
        }

        removeHittestValue(instance, obj.mesh);
        removeHittestValue(instance, obj.object);
    }
    

    removeHittestValue(instance, obj);

}

function updateProgressBarObject(obj) {

    if(!obj) {
        return;
    }

    if(!obj.custContext) {
        return;
    }

    let sizeY = 0.5 * obj.scale;
    let sizeX = 4 * obj.scale;
    
    if(obj.object && obj.object.children.length > 0) {
        obj.object.children[0].scale.y = sizeY;
        obj.object.children[0].scale.x = sizeX;
    }
    
    obj.custContext.fillStyle = "#222222";
    obj.custContext.fillRect(0,0,100,6);

    obj.custContext.fillStyle = obj.color;
    obj.custContext.fillRect(0,0,obj.progress,6);

    obj.custContext.strokeStyle = "#111111";
    obj.custContext.moveTo(0,0);
    obj.custContext.lineTo(100,0);
    obj.custContext.lineTo(100,6);
    obj.custContext.lineTo(0,6);
    obj.custContext.lineTo(0,0);
    obj.custContext.stroke();


    obj.barTexture.needsUpdate = true;
}

function getMaterial(color, opacity, texture, useBasic, emissive, metal, env, txHeight = 1, topMat = null) {

    if(!emissive) {
        emissive = null;
    }

    if(!metal) {
        metal = false;
    }

    if(!env) {
        env = null;
    }

    let txtName = "";

    if(!useBasic) {
        useBasic = false;
    }

    if(!texture) {
        texture = null;
    } else {
        txtName = "tx." + hash(texture);
    }

    let matName = color + "." + opacity + "." + txtName;

    if(useBasic) {
        matName = matName + ".ub";
    }

    if(emissive) {
        matName +=( "." + emissive);
    }

    if(metal) {
        matName += (".met");
    }

    matName += (".txH" + txHeight);

    if(topMat) {
        matName += "tm." + hash(topMat);
    }

    if(commonMaterials[matName]) {
        return commonMaterials[matName];
    }

    let matOptions = {};

    if(color && !texture) {
        matOptions.color = color;
    }

    if(opacity != 1) {
        matOptions.opacity = opacity;
        matOptions.transparent = true;
    }

    if(texture) {

        let topTxName = txtName;

        if(txHeight != 1) {
            txtName += ".txH" + txHeight;
        }
        
        if(topMat) {
            topTxName = hash(topMat);
        }

        if(txtName == topTxName) {
            let tx = commonMatTx[txtName];

            if(!tx) {
                tx = TEXTURE_LOADER.load(texture);

                tx.magFilter = NearestFilter;
                tx.minFilter = NearestFilter;
                tx.colorSpace = USE_COLORSPACE;

                commonMatTx[txtName] = tx;
            }

            
            matOptions.map = tx;
        } else {

            if(!topMat) {
                topMat = texture;
            }

            let topTx = commonMatTx[topTxName];

            if(!topTx) {
                topTx = TEXTURE_LOADER.load(topMat);
                
                topTx.magFilter = NearestFilter;
                topTx.minFilter = NearestFilter;
                topTx.colorSpace = USE_COLORSPACE;

                commonMatTx[topTxName] = topTx;
            }

            let midTx = commonMatTx[txtName];

            if(!midTx) {

                midTx = TEXTURE_LOADER.load(texture);
                
                midTx.magFilter = NearestFilter;
                midTx.minFilter = NearestFilter;
                midTx.colorSpace = USE_COLORSPACE;

                midTx.repeat.set(1, txHeight);

                commonMatTx[txtName] = midTx;
            }

            const materials = [];

            for(let i = 0; i < 6; i++) {
                const ob = JSON.parse(JSON.stringify(matOptions));
                
                if(i == 2 || i == 3) {
                    ob.map = topTx;
                } else {
                    ob.map = midTx;
                }

                materials.push(getFinalMat(ob, emissive, metal, useBasic));
            }

            commonMaterials[matName] = materials;

            return materials;
        }

    }

    const mat = getFinalMat(matOptions, emissive, metal, useBasic);

    commonMaterials[matName] = mat;

    return mat;
}

const pendingSpriteTextures = {};
const canvasSpriteTextures = new WeakMap();

function getSpriteTexture(src, callback) {
    if(typeof src !== "string") {
        if(canvasSpriteTextures.has(src)) {
            callback(canvasSpriteTextures.get(src));
            return;
        }

        const canvasTexture = new CanvasTexture(src);
        canvasTexture.magFilter = NearestFilter;
        canvasTexture.minFilter = NearestFilter;
        canvasTexture.colorSpace = USE_COLORSPACE;

        canvasSpriteTextures.set(src, canvasTexture);
        callback(canvasTexture);
        return;
    }

    let txNme = src;

    if(src.length > 200) {
        txNme = hash(src);
    }

    if(commonSpriteTextures[txNme]) {
        callback(commonSpriteTextures[txNme]);
        return;
    }

    if(pendingSpriteTextures[txNme]) {
        pendingSpriteTextures[txNme].push(callback);
        return;
    }

    pendingSpriteTextures[txNme] = [callback];

    TEXTURE_LOADER.load(src, function(tx) {
        tx.needsUpdate = true;

        tx.magFilter = NearestFilter;
        tx.minFilter = NearestFilter;

        tx.colorSpace = USE_COLORSPACE;

        commonSpriteTextures[txNme] = tx;

        const callbacks = pendingSpriteTextures[txNme] || [];
        delete pendingSpriteTextures[txNme];

        for(let i = 0; i < callbacks.length; i++) {
            callbacks[i](tx);
        }
    });
}

function getSpriteMaterial(src,opacity,color,callback) {
    let txNme = src;

    if(opacity == undefined && opacity == null) {
        opacity = 1;
    }

    if(!color) {
        color = "";
    }

    if(src.length > 200) {
        txNme = hash(src);
    }

    if(color) {
        txNme += "." + color;
    }

    let matName = "spr" + txNme + "." + opacity + "." + color;

    if(commonMaterials[matName]) {
        callback(commonMaterials[matName]);
        return;
    }

    if(commonSpriteTextures[txNme]) {
        let tx = commonSpriteTextures[txNme];
        completeSpriteMaterialLoad(callback,matName,tx,opacity);
    } else {
        TEXTURE_LOADER.load(src,function(tx){

            tx.needsUpdate = true;

            tx.magFilter = NearestFilter;
            tx.minFilter = NearestFilter;

            tx.colorSpace = USE_COLORSPACE;

            commonSpriteTextures[txNme] = tx;

            completeSpriteMaterialLoad(callback,matName,tx,opacity);
        });
        
    }
}

function normalizeObjectPosition(obj) {

    if(!obj || obj.isDisposed) {
        return;
    }

    if(obj.type == "cube") {
        const useZ = (obj.z * 2) + obj.height;
        obj.object.position.set((obj.x * 2) + 1, useZ, (obj.y * 2) + 1);
    }

    if(obj.type == "circle" || obj.type == "fakelight" || obj.type == "text" || obj.type == "sprite" || obj.type == "bar" || obj.type == "badge") {

        let useZ = (obj.z * 2) + 1;

        if(obj.type == "fakelight") {
            useZ = (obj.z * 2);
        }

        obj.object.position.set((obj.x * 2) + 1, useZ, (obj.y * 2) + 1);
    }

    if(obj.type == "mesh") {

        let x = (obj.x * 2 + (obj.width));
        let y = (obj.y * 2 + (obj.height));
        let z = (obj.z * 2);

        // matches the instanced VPP batch path's x/y centering (ceil of tile pos +
        // half the model's actual width/depth) - the generic !isSymmetrical fallback
        // below assumes a flat 1-tile-wide model and ignores centerInTile, which put a
        // standalone (blockInstancing) vpp mesh off by up to a whole tile
        if(obj.subType == "vpp" && obj.centerInTile && obj.scale == 1) {
            x = Math.ceil(x);
            y = Math.ceil(y);
        } else if(!obj.isSymmetrical) {
            x = (obj.x + 0.5) * 2;
            y = (obj.y + 0.5) * 2;
        }

        // matches the instanced VPP batch path (tall = size.y / 2 added to z) - without
        // this a standalone (blockInstancing) vpp mesh sits half its height too low
        if(obj.subType == "vpp" && obj.rawTallness) {
            z += obj.rawTallness / 2;
        }

        obj.object.position.set(x, z, y);

        if(!obj.mesh) {
            return;
        }

        if(obj.isSymmetrical) {
            // VPP geometry is bottom-anchored, not centered. Use the center
            // measured in finishInitMeshObject so the base sits on obj.z;
            // non-VPP symmetrical meshes keep their previous origin.
            let meshY = 0;

            if(obj.subType == "vpp") {
                meshY = -(obj.rawCenterY || 0);
            }

            obj.mesh.position.set(-obj.width, meshY, -obj.height);
        }

    }

    if(obj.rot != undefined && obj.type != "instancecube") {

        let rotItem = obj.object;

        if(obj.type == "mesh" && obj.mesh && obj.subType != "vpp") {
            rotItem = obj.mesh;
        }

        if(obj.rot.x != undefined && obj.rot.y != undefined && obj.rot.z != undefined) {
            rotItem.rotation.set(MathUtils.degToRad(obj.rot.x), MathUtils.degToRad(obj.rot.y), MathUtils.degToRad(obj.rot.z));
        } else {
            rotItem.rotation.set(0, MathUtils.degToRad(obj.rot), 0);
        }

        
    }

    if(obj.type == "pointlight") {
        let x = (obj.x * 2 + 0.5);
        let y = (obj.y * 2 + 0.5);
        let z = (obj.z * 2 + 0.5);

        if(obj.absPos) {
            x = obj.x * 2;
            y = obj.y * 2;
        }

        obj.object.position.set(x, z, y);
    }

    if(obj.type == "fogofwar") {

        let x = (obj.x * 2 + obj.width);
        let y = (obj.y * 2 + obj.height);
        let z = (obj.z * 2);

        

        obj.object.rotation.set(MathUtils.degToRad(90),0,0);

        obj.object.position.set(x, z, y);
    }

    if(obj.type == "instancecube") {


        obj.mesh.count = obj.instancePositions.length;

        for(let i = 0; i < obj.instancePositions.length; i++) {

            const posData = obj.instancePositions[i];

            let color = obj.color;

            if(posData.c) {
                color = posData.c;
            }

            const useZ = (posData.z * 2) + 1;

            obj.object.position.set((posData.x * 2) + 1, useZ, (posData.y * 2) + 1);
            obj.object.updateMatrix();


            obj.mesh.setMatrixAt(i, obj.object.matrix);
            obj.mesh.setColorAt(i, new Color(color));

        }

        obj.mesh.instanceMatrix.needsUpdate = true;
        obj.mesh.instanceColor.needsUpdate = true;
        
    }

    
    if(obj && obj.mesh) {
        obj.mesh.needsUpdate = true;

        if(obj.mesh.computeBoundingSphere) {
            obj.mesh.computeBoundingSphere();
        }

    }
    
    if(obj && obj.object) {
        obj.object.updateMatrix();
    }

    if(obj.bmBatch) {
        refreshBMInstance(obj);
    }
}

function removeObjectFromThree(instance, object, andDispose) {
        
    if(!instance || !object) {
        return;
    }

    if(!andDispose) {
        andDispose = false;
    }

    if(object.children) {
        while(object.children.length > 0) { 
            let obj = object.children[0];

            object.remove(obj);

            if(andDispose) {
                if(obj.dispose) {
                    obj.dispose();
                }

                if(obj.material && obj.material.dispose && !(obj.userData && obj.userData.preserveMaterial)) {
                    obj.material.dispose();
                }

                if(obj.geometry && obj.geometry.dispose) {
                    obj.geometry.dispose();
                }
            }
        }
    }
    
    instance.scene.remove(object);

    removeObjFromHittest(instance,object);

    if(object.dispose) {
        object.dispose();
    }

    if(object.material && object.material.dispose && !(object.userData && object.userData.preserveMaterial)) {
        object.material.dispose();
    }

    if(object.geometry && object.geometry.dispose) {
        object.geometry.dispose();
    }
}

/**
 * Removes a chunk mesh and releases the textures the chunk owns. removeObjectFromThree()
 * handles the material and geometry, but materials do not dispose their maps, and legacy
 * chunks share the atlas material, so only explicitly-owned textures may be released.
 */
function removeChunkObjectFromThree(instance, object) {
    if(!object) {
        return;
    }

    const owned = object.userData && object.userData.ownedTextures;

    if(owned) {
        for(let i = 0; i < owned.length; i++) {
            const texture = owned[i];

            if(texture && texture.dispose) {
                texture.dispose();
            }
        }

        object.userData.ownedTextures = null;
    }

    removeObjectFromThree(instance, object, true);
}

function getTextureIndex(options,chunkData,instance) {

    if(!options) {
        options = {};
    }

    if(!options.texture) {
        return;
    }

    if(options.opacity == null || options.opacity == undefined) {
        options.opacity = 1;
    }

    options.roughness = normalizeChunkMaterialValue(options.roughness, 1);
    options.metalness = normalizeChunkMaterialValue(options.metalness, 0);

    if(!options.topBlendColor) {
        options.topBlendColor = null;
    }

    if(!options.speckles) {
        options.speckles = null;
    }

    if(!options.slope) {
        options.slope = null;
    }

    if(!options.roads) {
        options.roads = null;
    }
    
    if(!options.noise) {
        options.noise = false;
    }

    if(!options.noiseSize) {
        options.noiseSize = 16;
    }


    let noiseHalfer = 5;

    if(options.noiseVariance) {
        noiseHalfer = options.noiseVariance;
    }

    let noiseVariance = noiseHalfer * 2;
    

    let refName = options.texture;

    if(options.noise) {
        refName += ".ynX" + noiseVariance;
    } else {
        refName += ".nn";
    }

    refName += ".ns" + options.noiseSize;

    if(options.topBlendColor) {
        refName += ".tb:" + options.topBlendColor;
    } else {
        refName += ".ntb";
    }

    refName += ".op" + options.opacity;
    refName += ".rg" + options.roughness;
    refName += ".mt" + options.metalness;

    if(options.speckles) {

        options.speckles.sort(function(a,b) {
            const aName = a.color + "-" + a.chance;
            const bName = b.color + "-" + b.chance;

            if(aName > bName) {
                return 1;
            }

            if(aName < bName) {
                return -1;
            }

            return 0;
        });

        for(let i = 0; i < options.speckles.length; i++) {
            let speckle = options.speckles[i];

            refName += ".spk" + speckle.color + "-" + speckle.chance;
        }
    }

    if(options.roads) {

        options.roads.sort(function(a,b) {
            const aName = a.dir + "-" + a.color + "-" + a.width;
            const bName = b.dir + "-" + b.color + "-" + b.width;

            if(aName > bName) {
                return 1;
            }

            if(aName < bName) {
                return -1;
            }

            return 0;
        });

        const roadNameBuild = {};

        for(let i = 0; i < options.roads.length; i++) {
            const road = options.roads[i];

            const roadBase = road.color + "." + road.width;

            if(!roadNameBuild[roadBase]) {
                roadNameBuild[roadBase] = {
                    "n": "0",
                    "ne": "0",
                    "e": "0",
                    "se": "0",
                    "s": "0",
                    "sw": "0",
                    "w": "0",
                    "nw": "0"
                };
            }

            roadNameBuild[roadBase][road.dir] = "1";
        }


        for(let roadBase in roadNameBuild) {
            refName += ".rd" + roadBase;

            for(let dir in roadNameBuild[roadBase]) {
                refName += ("-" + dir + roadNameBuild[roadBase][dir]);
            }
        }
    }

    let brick = false;
    let brickSize = 0;

    let brickAlt = options.texture;
    let brickAltOdd = options.texture;
    let brickAltEven = options.texture;

    if(options.topAlt) {
        refName += ".ta" + options.topAlt;
        brickAlt = options.topAlt;
        brickAltEven = options.topAlt;
    }

    let brickMortarFactor = -20;

    let brickNoiseVariance = noiseVariance * 2;
    let brickNoiseHalfer = noiseHalfer * 2;


    if(options.brick) {


        refName += ".brk";


        brick = true;
        brickSize = 8;
    }

    let checkered = false;
    let checkerSize = 0;

    if(options.gridline) {
        refName += ".gl";
    }

    if(options.checkered) {
        refName += ".chk";
        checkered = true;
        checkerSize = 4;
    }

    if(options.checkered || options.brick) {
        let brickAdj = randomIntFromInterval(0,brickNoiseVariance);
        brickAdj -= brickNoiseHalfer;

        brickAlt = LightenDarkenColor(brickAlt,brickAdj);

        brickAdj = randomIntFromInterval(0,brickNoiseVariance);
        brickAdj -= brickNoiseHalfer;

        brickAltOdd = LightenDarkenColor(brickAltOdd,brickAdj);

        brickAdj = randomIntFromInterval(0,brickNoiseVariance);
        brickAdj -= brickNoiseHalfer;

        brickAltEven = LightenDarkenColor(brickAltEven,brickAdj);
    }

    if(options.pppTextureData) {
        const datHash = hash(options.pppTextureData);
        refName += ".pppdat" + datHash;

        if(options.pppTextureDataColor) {
            refName += options.pppTextureDataColor.replace("#","");
        }
    }

    if(textureAtlas[refName]) {
        return textureAtlas[refName].idx;
    }

    let textObj = {
        idx: curAtlasIndex,
        canvas: null,
        loading: true,
        opacity: options.opacity,
        roughness: options.roughness,
        metalness: options.metalness
    };

    curAtlasIndex++;

    textureAtlas[refName] = textObj;

    textObj.canvas = document.createElement("canvas");

    textObj.canvas.style.imageRendering = "pixelated";
    
    const buildContext = textObj.canvas.getContext("2d");
    buildContext.imageSmoothingEnabled = false;

    textObj.canvas.height = useTextureSize;
    textObj.canvas.width = useTextureSize;

    // .ppp data loading 
    if(options.pppTextureData) {

        let color = null;
        let colrStr = "";

        if(options.pppTextureDataColor) {
            color = options.pppTextureDataColor;
            colrStr = color;
        }

        const datHash = hash(options.pppTextureData) + colrStr.replace("#","");
        const ret = commonPPPTextures[datHash];

        if(ret) {

            buildContext.drawImage(ret,0,0, useTextureSize, useTextureSize);

            if(options.gridline) {
                drawTextureGridline(buildContext);
            }

            textObj.loading = false;

            resetAtlasTexture();
        } else {

            renderPPP({
                callback: function(img) {
                    buildContext.drawImage(img,0,0, useTextureSize, useTextureSize);
                    textObj.loading = false;
                    commonPPPTextures[datHash] = img;

                    if(options.gridline) {
                        drawTextureGridline(buildContext);
                    }

                    resetAtlasTexture();

                    if(chunkData && instance && instance.removeChunk) {
                        let rOrder = "0";

                        if(chunkData.rOrder) {
                            rOrder = chunkData.rOrder;
                        }

                        instance.removeChunk(chunkData.x,chunkData.y,rOrder);
                        instance.addChunk(chunkData);
                    }
                },
                source: options.pppTextureData,
                color: color
            });
        }

        resetAtlasTexture();

        return textureAtlas[refName].idx;
    }

    // color loading 
    if(options.texture.indexOf("#") == 0 || options.texture == "transparent") {

        if(!options.topBlendColor && !options.noise && !options.speckles && !options.checkered && !options.brick) {
            buildContext.fillStyle = options.texture;
            buildContext.fillRect(0,0, useTextureSize, useTextureSize);
            
        } else {
            let noisePartSizeWidth = useTextureSize / options.noiseSize;
            let noisePartSizeHeight = useTextureSize / options.noiseSize;

            let halfNoiseSize =  Math.round(options.noiseSize / 2);

            let startingX = 0;
            let xAdder = 1;


            for(let x = startingX; x < options.noiseSize; x += xAdder) {

                let topPos = randomIntFromInterval(1,Math.floor(options.noiseSize * 0.4));

                let startingY = 0;
                let yAdder = 1;

                for(let y = startingY; y < options.noiseSize; y += yAdder) {

                    let fillColor = options.texture;
                    
                    // auto-checkers
                    if(checkered) {
                        let xBrickOffset = x;

                        let brickRow = Math.floor(y / checkerSize);

                        let evenRow = false;
                        let colOffset = 0;

                        if(brickRow % 2 == 0) {
                            evenRow = true;
                            colOffset = Math.floor(brickSize / 2);
                            xBrickOffset -= brickSize / 2;
                        }

                        let brickCol = Math.floor((x - colOffset) / checkerSize);

                        let evenCol = false;

                        if(brickCol % 2 == 0) {
                            evenCol = true;
                            
                        }

                        if(evenCol) {
                            fillColor = brickAlt;

                            if(evenRow) {
                                fillColor = brickAltOdd;
                            }
                        } else {
                            if(evenRow) {
                                fillColor = brickAltEven;
                            }
                        }

                        // is this a brick line
                        if(y % (brickSize / 2) == 0 || xBrickOffset % brickSize == 0) {
                            //fillColor = LightenDarkenColor(fillColor,brickMortarFactor);
                        }

                        if(y % (brickSize / 2) == 0) {
                            //fillColor = LightenDarkenColor(fillColor,brickMortarFactor);
                        }

                        if(xBrickOffset % brickSize == 0) {
                            //fillColor = LightenDarkenColor(fillColor,brickMortarFactor);
                        }

                    }


                    // auto-brick
                    if(brick) {
                        let xBrickOffset = x;

                        let brickRow = Math.floor(y / (brickSize / 2));

                        let evenRow = false;
                        let colOffset = 0;

                        if(brickRow % 2 == 0) {
                            evenRow = true;
                            colOffset = Math.floor(brickSize / 2);
                            xBrickOffset -= brickSize / 2;
                        }

                        let brickCol = Math.floor((x - colOffset) / brickSize);

                        let evenCol = false;

                        if(brickCol % 2 == 0) {
                            evenCol = true;
                            
                        }

                        if(evenCol) {
                            fillColor = brickAlt;

                            if(evenRow) {
                                fillColor = brickAltOdd;
                            }
                        } else {
                            if(evenRow) {
                                fillColor = brickAltEven;
                            }
                        }

                        // is this a brick line
                        if(y % (brickSize / 2) == 0 || xBrickOffset % brickSize == 0) {
                            fillColor = LightenDarkenColor(fillColor,brickMortarFactor);
                        }
                    }

                    if(options.topBlendColor) {
                        if(y < topPos) {
                            fillColor = options.topBlendColor;
                        }
                    }

                    if(options.speckles) {
                        for(let i = 0; i < options.speckles.length; i++) {
                            let speckle = options.speckles[i];

                            let speckleChance = randomIntFromInterval(0,100);

                            if(speckleChance <= speckle.chance) {
                                fillColor = speckle.color;
                            }
                        }
                    }

                    if(options.roads) {
                        for(let i = 0; i < options.roads.length; i++) {
                            let road = options.roads[i];

                            let halfRoadSize = Math.round(road.width / 2);

                            if(road.dir == "e") {
                                if(y > (halfNoiseSize - halfRoadSize) && y < (halfNoiseSize + halfRoadSize)) {
                                    if(x <= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                            if(road.dir == "w") {
                                if(y > (halfNoiseSize - halfRoadSize) && y < (halfNoiseSize + halfRoadSize)) {
                                    if(x >= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                            if(road.dir == "s") {
                                if(x > (halfNoiseSize - halfRoadSize) && x < (halfNoiseSize + halfRoadSize)) {
                                    if(y <= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                            if(road.dir == "n") {
                                if(x > (halfNoiseSize - halfRoadSize) && x < (halfNoiseSize + halfRoadSize)) {
                                    if(y >= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                            if(road.dir == "nw") {
                                if(x > (y - halfRoadSize) && x <= (y + halfRoadSize)) {
                                    if(y >= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                            if(road.dir == "se") {
                                if(x > (y - halfRoadSize) && x <= (y + halfRoadSize)) {
                                    if(y <= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }



                            if(road.dir == "ne") {
                                if(x > options.noiseSize - (y + halfRoadSize) && x <= options.noiseSize - (y - halfRoadSize)) {
                                    if(y >= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                            if(road.dir == "sw") {
                                if(x > options.noiseSize - (y + halfRoadSize) && x <= options.noiseSize - (y - halfRoadSize)) {
                                    if(y <= halfNoiseSize) {
                                        fillColor = road.color;
                                    }
                                }
                            }

                        }
                    }

                    if(options.noise && fillColor != "transparent") {
                        let adjAmount = randomIntFromInterval(0,noiseVariance);
                        adjAmount -= noiseHalfer;

                        fillColor = LightenDarkenColor(fillColor,adjAmount);
                    }

                    buildContext.fillStyle = fillColor;

                    buildContext.fillRect(x * noisePartSizeWidth,y * noisePartSizeHeight,noisePartSizeWidth,noisePartSizeHeight);
                }
            }
        }

        if(options.gridline) {
            drawTextureGridline(buildContext);
        }

        textObj.loading = false;
        requestAtlasRebuild();

        return textureAtlas[refName].idx;
    }

    // if we got here, regular image loading 
    const img = new Image();
    img.onload = function(){
        buildContext.drawImage(img, 0, 0, useTextureSize, useTextureSize);

        if(options.gridline) {
            drawTextureGridline(buildContext);
        }

        textObj.loading = false;
        requestAtlasRebuild();
    };
    img.src = options.texture;

    requestAtlasRebuild();

    return -1;
}

// rebuilds the shared atlas immediately, unless a chunk build is in progress (see addChunk()),
// in which case it's deferred to a single rebuild once that chunk's whole tile loop is done
function requestAtlasRebuild() {
    if(atlasBatchingActive) {
        atlasRebuildPending = true;
        return;
    }

    resetAtlasTexture();
}

function addChunkObPart(
    instance, 
    obj, 
    data, 
    x, 
    z, 
    defTop, 
    defBot, 
    defMid, 
    defTexture, 
    defMidBleed, 
    positions, 
    normals, 
    uvs, 
    indices, 
    totalAtlasSize, 
    waterColor, 
    hasWater,
    waterPositions,
    waterNormals,
    waterUvs,
    waterIndices,
    haloOffset = 0,
    waterShore = []
) {
    let floorZ = 0;
    let useTop = defTop;
    let useBottom = defBot;
    let useMid = defMid;
    let waterTop = null;

    // halo tiles (present only for neighbor lookups across chunk borders) never get their own
    // geometry - x/z stay raw for indexing data.data, these are the local in-chunk mesh coords
    const renderX = x - haloOffset;
    const renderZ = z - haloOffset;

    if(!obj.isWater) {
        obj.isWater = false;
    }

    if(obj.z) {
        floorZ = obj.z;
    }

    if(!data.topOnly && (obj.middle || obj.middleRoughness != undefined || obj.middleMetalness != undefined)) {

        useMid = getTextureIndex({
            texture: obj.middle || defTexture.middle,
            noise: defTexture.noise,
            noiseSize: instance.vppSize,
            topBlendColor: defMidBleed,
            roughness: obj.middleRoughness != undefined ? obj.middleRoughness : defTexture.middleRoughness,
            metalness: obj.middleMetalness != undefined ? obj.middleMetalness : defTexture.middleMetalness
        }, data, instance);

        if(useMid == -1) {
            setTimeout(function() {
                instance.addChunk(data);
            }, 200);
        
            return null;
        }
                
    }

    if(!data.topOnly && (obj.bottom || obj.bottomRoughness != undefined || obj.bottomMetalness != undefined)) {

        useBottom = getTextureIndex({
            texture: obj.bottom || defTexture.middle,
            noise: defTexture.noise,
            noiseSize: instance.vppSize,
            topBlendColor: null,
            roughness: obj.bottomRoughness != undefined ? obj.bottomRoughness : defTexture.bottomRoughness,
            metalness: obj.bottomMetalness != undefined ? obj.bottomMetalness : defTexture.bottomMetalness
        },data,instance);

        if(useBottom == -1) {
            setTimeout(function() {
                instance.addChunk(data);
            }, 200);
        
            return null;
        }
    }

    if(obj.top || obj.topRoughness != undefined || obj.topMetalness != undefined) {

        let opacity = 1;
        let topNoise = defTexture.noise;
        

        if(obj.isWater) {

            //floorZ = 1;

            waterTop = getTextureIndex({
                texture: obj.top,
                noise: true,
                noiseSize: instance.vppSize,
                topBlendColor: null,
                opacity: 0.7,
                roughness: 0.5,
                metalness: 0.0
            },data,instance);

            if(!waterTop) {
                setTimeout(function() {
                    instance.addChunk(data);
                }, 200);
            
                return null;
            }


        }

        let speckles = null;
        let roads = null;

        if(obj.speckles) {
            speckles = obj.speckles;
        }

        if(obj.roads) {
            roads = obj.roads;
        }

        let useNoise = topNoise;

        if(obj.noise != undefined) {
            useNoise = obj.noise;
        }

        let noiseVariance = null;

        if(obj.noiseVariance != undefined) {
            noiseVariance = obj.noiseVariance;
        }

        let brick = false;
        let checkered = false;
        let topAlt = null;
        let gridline = false;

        let pppTextureData = null;
        let pppTextureDataColor = null;

        if(obj.pppTextureData != undefined) {
            pppTextureData = obj.pppTextureData;
        }

        if(obj.pppTextureDataColor != undefined) {
            pppTextureDataColor = obj.pppTextureDataColor;
        }

        if(obj.gridline != undefined) {
            gridline = obj.gridline;
        }

        if(obj.brick != undefined) {
            brick = obj.brick;
        }

        if(obj.checkered != undefined) {
            checkered = obj.checkered;
        }

        if(obj.topAlt != undefined) {
            topAlt = obj.topAlt;
        }

        let topTx = obj.top || defTexture.top;

        if(obj.isWater) {
            topTx = obj.middle || defTexture.middle || topTx;
        }

        useTop = getTextureIndex({
            texture: topTx,
            noise: useNoise,
            noiseSize: instance.vppSize,
            topBlendColor: null,
            opacity: opacity,
            roughness: obj.topRoughness != undefined ? obj.topRoughness : defTexture.topRoughness,
            metalness: obj.topMetalness != undefined ? obj.topMetalness : defTexture.topMetalness,
            speckles: speckles,
            roads: roads,
            noiseVariance: noiseVariance,
            brick: brick,
            gridline: gridline,
            checkered: checkered,
            topAlt: topAlt,
            pppTextureDataColor: pppTextureDataColor,
            pppTextureData: pppTextureData
        },data,instance);

        if(useTop == -1) {
            setTimeout(function() {
                instance.addChunk(data);
            }, 200);
        
            return null;
        }
    }

    if(waterTop && obj.isWater) {
        hasWater = true;

        for (const {dir, corners, uvRow, altcorners, slopes, smdepress} of TEXTURE_FACES) {
            //const ux = x + dir[0];
            //const uy = obj.z + dir[1];
            //const uz = z + dir[2];

            if(uvRow != 2) {
                continue;
            }

            let ndx = waterPositions.length / 3;
            const edgeShore = SHORE_EDGE_OFFSETS.map(function(offset) {
                const neighbor = data.data[x + offset[0]] && data.data[x + offset[0]][z + offset[1]];
                return neighbor && !neighbor.isWater ? 1 : 0;
            });

            for (const {pos, uv} of altcorners) {
                waterPositions.push(pos[0] + renderX, pos[1] + obj.z, pos[2] + renderZ);
                waterNormals.push(...dir);

                let tx = waterTop;
                           

                let textureRow = 0;

                let utx = useTextureSize * TEXTURE_SIZE_MULTIPLIER;

                let uvx = (tx +   uv[0]) * utx / totalAtlasSize;

                let uvy = 1 - (textureRow + 1 - uv[1]) * utx / utx;

                if(instance.chunkWaterMode === "shader") {
                    waterUvs.push(uv[0], uv[1]);
                    waterShore.push(...edgeShore);
                } else {
                    waterUvs.push(uvx,uvy);
                }
            }

            waterIndices.push(
                ndx, ndx + 1, ndx + 2,
                ndx + 2, ndx + 1, ndx + 3
            );
        }
    }

    let by = 0;

    if(waterTop && obj.isWater) {
        by = 1;
    }

    //by = 1;

    for(let y = by; y < WORLD_HEIGHT; y++) {
        // there is ground here
        if(y <= floorZ) {

            // topOnly chunks (flat decal overlays like roads) never need buried layers or side/bottom
            // faces - skip straight to just the top face at the actual surface height
            if(data.topOnly && y != floorZ) {
                continue;
            }

            for (const {dir, corners, uvRow, altcorners, slopes, smdepress} of TEXTURE_FACES) {

                if(data.topOnly && uvRow != 2) {
                    continue;
                }

                const ux = x + dir[0];
                const uy = y + dir[1];
                const uz = z + dir[2];

                
                const neighbor = getChunkTileNeighbor(
                    data.data,
                    ux,
                    uy,
                    uz,
                    obj.isDepressed
                );
                
                let shouldSkip = false;

                // waterNeighbor must be tracked per face: if it stays set once found, every later
                // face of this tile (even ones facing away from water, and every buried y-layer)
                // gets force-emitted plus the water skirt, dangling geometry below the map
                let waterNeighbor = false;

                if(neighbor && neighbor != -1) {
                    if(!neighbor.isWater) {
                        neighbor.isWater = false;
                    } else {
                        waterNeighbor = true;
                    }

                    if(!obj.isWater) {
                        obj.isWater = false;
                    }

                    shouldSkip = true;

                         
                    
                    if(obj.isWater != neighbor.isWater) {
                        shouldSkip = false;
                    }

                    if(shouldSkip) {
                        if((obj.slope || neighbor.slope) && (obj.slope != neighbor.slope)) {
                            //shouldSkip = false;
                        }
                    }
                } else {
                    if(data.noSides && uvRow != 2 && neighbor != -1) {
                        shouldSkip = true;
                    }
                }

                if(waterNeighbor) {
                    shouldSkip = false;
                }
                    
                if(obj.isWater) {
                    hasWater = true;

                    if(neighbor && neighbor.isWater) {
                        shouldSkip = true;
                    }
                }

                if(!shouldSkip) {
                    let ndx = positions.length / 3;

                    let usecor = corners;


                    if(obj.isWater && y == floorZ) {
                        usecor = altcorners;
                    }

                    if(obj.isDepressed) {
                        usecor = smdepress;
                    }

                    if(obj.slope && slopes[obj.slope]) {
                        usecor = slopes[obj.slope];
                    }

                    let doWater = obj.isWater;
                    //doWater = false;

                    if(doWater) {

                        for (const {pos, uv} of corners) {
                            positions.push(pos[0] + renderX, (pos[1] + y) - 1, pos[2] + renderZ);
                            normals.push(...dir);

                            // the sunken top of the water column (the visible ocean floor) uses
                            // the tile's bottom color, while the underwater side walls use the
                            // middle/side color so they can match the dirt sides of land tiles
                            let tx = useBottom;

                            if(uvRow == 0) {
                                tx = useMid;
                            }

                            let textureRow = 0;

                            let utx = useTextureSize * TEXTURE_SIZE_MULTIPLIER;

                            let uvx = (tx +   uv[0]) * utx / totalAtlasSize;

                            let uvy = 1 - (textureRow + 1 - uv[1]) * utx / utx;

                            uvs.push(uvx, uvy);
                        }

                        indices.push(
                            ndx, ndx + 1, ndx + 2,
                            ndx + 2, ndx + 1, ndx + 3
                        );
                    } else {
                        for (const {pos, uv} of usecor) {
                            positions.push(pos[0] + renderX, pos[1] + y, pos[2] + renderZ);
                            normals.push(...dir);

                            let tx = useMid;
                                    
                            if(uvRow == 2) {
                                tx = useTop;
                            }

                            if(uvRow == 1) {
                                tx = useBottom;
                            }

                            let textureRow = 0;

                            let utx = useTextureSize * TEXTURE_SIZE_MULTIPLIER;

                            let uvx = (tx +   uv[0]) * utx / totalAtlasSize;

                            let uvy = 1 - (textureRow + 1 - uv[1]) * utx / utx;

                            uvs.push(uvx,uvy);
                        }

                        indices.push(
                            ndx, ndx + 1, ndx + 2,
                            ndx + 2, ndx + 1, ndx + 3
                        );

                        // the water skirt hangs one unit below the current layer to meet the sunken
                        // water column; at the world floor (y == 0) there is nothing below, so it
                        // would just stick out beneath the bottom of the map
                        if((waterNeighbor && y > 0) || obj.slope) {

                            ndx = positions.length / 3;

                            for (const {pos, uv} of corners) {

                                let uyy = (pos[1] + y) - 1;

                                if(obj.slope) {
                                    uyy = pos[1] + y;
                                }

                                positions.push(pos[0] + renderX, uyy, pos[2] + renderZ);
                                normals.push(...dir);

                                let tx = useBottom;

                                let textureRow = 0;
    
                                let utx = useTextureSize * TEXTURE_SIZE_MULTIPLIER;

                                let uvx = (tx +   uv[0]) * utx / totalAtlasSize;
    
                                let uvy = 1 - (textureRow + 1 - uv[1]) * utx / utx;
    
                                uvs.push(uvx,uvy);
                            }
    
                            indices.push(
                                ndx, ndx + 1, ndx + 2,
                                ndx + 2, ndx + 1, ndx + 3
                            );
                        }
                    }
                }
            }
        }
    }

    return {
        waterColor: waterColor,
        hasWater: hasWater
    };
}

function clearAllParticleSystems(instance) {

    const toDel = [];

    for(let systemname in instance.particleSystems) {
        const system = instance.particleSystems[systemname];

        removeObjectFromThree(instance,system.points,true);

        // addParticleSystem() loads its particle image into a ShaderMaterial uniform, not
        // into a material map, so neither the material dispose path nor the scene removal
        // releases it. Drop the texture explicitly or every torn-down system leaks it.
        if(system.uniforms && system.uniforms.diffuseTexture && system.uniforms.diffuseTexture.value) {
            const texture = system.uniforms.diffuseTexture.value;

            if(texture.dispose) {
                texture.dispose();
            }
        }

        system.uniforms = null;
        system.points = null;
        system.geometry = null;
        system.material = null;

        toDel.push(systemname);
    }

    while(toDel.length) {
        delete instance.particleSystems[toDel.pop()];
    }

    instance.particleSystems = {};
}

function setCameraPosition(instance) {

    if(instance.vrSession) {
        setVRCameraTheta(instance);
    }

    let tgtOb = null;

    if(instance.cameraTarget) {
        if(instance.objects[instance.cameraTarget]) {
            tgtOb = instance.objects[instance.cameraTarget];
        }
    }

    let camNear = 1;

    if(instance.vrSession) {
        camNear = 0.1;
    }

    const camScale = instance.cameraScale;

    if(tgtOb && tgtOb.camGoal) {

        let prevX = instance.centerPosition.x;
        let prevY = instance.centerPosition.y;

        
        if(instance.vrSession) {

            instance.activeCamera.getWorldDirection(instance.currentVRVector);
            instance.currentVRCamRads = Math.atan2(instance.currentVRVector.x,instance.currentVRVector.z);



            let x = (tgtOb.x * 2 + (tgtOb.width));
            let y = (tgtOb.y * 2 + (tgtOb.height));
            let z = (tgtOb.z * 2);

            if(!tgtOb.isSymmetrical) {
                x = (tgtOb.x + 0.5) * 2;
                y = (tgtOb.y + 0.5) * 2;
            }

            instance.vrCamHolder.position.set(x, z, y);

            instance.centerPosition.x = tgtOb.x;
            instance.centerPosition.y = tgtOb.y;

            instance.vrCamHolder.scale.set(0.25,0.25,0.25);

        }


        if(instance.centerPosition.x != prevX || instance.centerPosition.y != prevY) {
            if(instance.cameraMovedFunction) {
                const cx = Math.floor(instance.centerPosition.x / instance.chunkSize);
                const cy = Math.floor(instance.centerPosition.y / instance.chunkSize);
        
                instance.cameraMovedFunction({
                    x: instance.centerPosition.x,
                    y: instance.centerPosition.y,
                    z: instance.centerPosition.z,
                    chunkX: cx,
                    chunkY: cy,
                    theta: instance.theta,
                    phi: instance.phi,
                    radius: instance.radius
                });
            }
            
        }
        

    } else {

        if(instance.vrSession) {
            instance.vrCamHolder.position.x = (instance.centerPosition.x * 2);
            instance.vrCamHolder.position.z = (instance.centerPosition.y * 2);
            instance.vrCamHolder.position.y = (instance.centerPosition.z * 2) + instance.radius;
    
            instance.vrCamHolder.position.y += instance.poleOffset;
        } else {
            instance.vrCamHolder.scale.set(camScale,camScale,camScale);

            instance.vrCamHolder.position.x = instance.radius * Math.sin( instance.theta * THREESISXY_PI ) * Math.cos( instance.phi * THREESISXY_PI );
            instance.vrCamHolder.position.y = instance.radius * Math.sin( instance.phi * THREESISXY_PI);
            instance.vrCamHolder.position.z = instance.radius * Math.cos( instance.theta * THREESISXY_PI) * Math.cos( instance.phi * THREESISXY_PI );
    
            instance.vrCamHolder.position.x += (instance.centerPosition.x * 2);
            instance.vrCamHolder.position.z += (instance.centerPosition.y * 2);
            instance.vrCamHolder.position.y += (instance.centerPosition.z * 2);
    
            instance.vrCamHolder.position.y += instance.poleOffset;
    
            instance.activeCamera.lookAt(
                (instance.centerPosition.x * 2),
                (instance.centerPosition.z * 2),
                (instance.centerPosition.y * 2)
            );
        }
    }

    instance.activeCamera.near = camNear;

    if(!instance.vrSession) {
        instance.camera.fov = 45;
    }

    if(instance.stardome) {
        instance.stardome.position.x = instance.centerPosition.x * 2;
        instance.stardome.position.y = instance.centerPosition.z * 2;
        instance.stardome.position.z = instance.centerPosition.y * 2;

        instance.stardome.geometry.attributes.position.needsUpdate = true;
    }

    if(instance.skydome) {
        instance.skydome.position.x = instance.centerPosition.x * 2;
        instance.skydome.position.y = instance.centerPosition.z * 2;
        instance.skydome.position.z = instance.centerPosition.y * 2;

        

        instance.skydome.geometry.attributes.position.needsUpdate = true;
    }


    if(instance.cameraMovedFunction) {
        let cx = Math.floor(instance.centerPosition.x / instance.chunkSize);
        let cy = Math.floor(instance.centerPosition.y / instance.chunkSize);
        
        instance.cameraMovedFunction({
            x: instance.centerPosition.x,
            y: instance.centerPosition.y,
            z: instance.centerPosition.z,
            chunkX: cx,
            chunkY: cy,
            theta: instance.theta,
            phi: instance.phi,
            radius: instance.radius
        });
    }

    updateFOVCamera(instance);
    normalizeSunPosition(instance);
    normalizeWaterPosition(instance);

    instance.shouldRender = true;
}

function getGroupRegionLines(tilesArray) {
    let i,j,l,tj,dTop,dRight,dBottom,dLeft;

    const linesToDraw = [];

    for(i = 0, l = tilesArray.length; i < l; i++) {
        const ti = tilesArray[i];
        const y1 = ti.y + 1;
        const x1 = ti.x + 1;

        dTop = true;
        dRight = true;
        dBottom = true;
        dLeft = true;

        let z = null;

        if(ti.z) {
            z = ti.z;
        }

        for(j = 0; j < tilesArray.length; j++) {
            tj = tilesArray[j];

            if(ti == tj) {
                continue;
            }

            if(ti.x == tj.x) {
                if(tj.y == ti.y - 1) {
                    dTop = false;
                }

                if(tj.y == y1) {
                    dBottom = false;
                }
            }

            if(ti.y == tj.y) {
                if(tj.x == ti.x - 1) {
                    dLeft = false;
                }

                if(tj.x == x1) {
                    dRight = false;
                }
            }
        }

        if(dTop) {
            linesToDraw.push({
                x1: ti.x,
                y1: ti.y,
                x2: x1,
                y2: ti.y,
                z: z
            });
        }

        if(dRight) {
            linesToDraw.push({
                x1: x1,
                y1: ti.y,
                x2: x1,
                y2: y1,
                z: z
            });
        }

        if(dBottom) {
            linesToDraw.push({
                x1: ti.x,
                y1: y1,
                x2: x1,
                y2: y1,
                z: z
            });
        }

        if(dLeft) {
            linesToDraw.push({
                x1: ti.x,
                y1: ti.y,
                x2: ti.x,
                y2: y1,
                z: z
            });
        }
    }

    return linesToDraw;
}

function clearOrientationViewer(instance) {

    let scene = instance.orientationScene;
    let cube = instance.orientationCube;
    let cam = instance.orientationCamera;

    if(cube) {

        if(cube.material && cube.material.dispose) {
            cube.material.dispose();
        }

        if(cube.geometry && cube.geometry.dispose) {
            cube.geometry.dispose();
        }

        if(cube.dispose) {
            cube.dispose();
        }

        if(scene) {
            scene.remove(cube);
        }
    }

    if(cam && cam.dispose) {
        cam.dispose();
    }

    if(instance.orientationHolder) {
        instance.orientationHolder.innerHTML = "";
    }

    instance.orientationHolder = null;
    instance.orientationCamera = null;
    instance.orientationCube = null;
    instance.orientationScene = null;
    instance.orientationRenderer = null;
}

function clearAutoCircleObjects(instance) {
    if(!instance) {
        return;
    }

    for(let i = 0; i < instance.curAutoCircleObjects.length; i++) {
        const obid = instance.curAutoCircleObjects[i];
        instance.removeObject(obid);
    }

    instance.curAutoCircleObjects = [];
}

function actualLocationToVirtual(instance, x, y) {
    instance.mouse.set((x / instance.lastWidth) * 2 - 1, - (y / instance.lastHeight) * 2 + 1);
    instance.raycaster.setFromCamera(instance.mouse, instance.activeCamera);

    try {
        const hits = instance.raycaster.intersectObjects(instance.hitTestObjects, true);
        return checkHits(hits);
    } catch(ex) {
        console.log(ex);
        return null;
    }
}

/**
 * @param {Scroll3dEngine} instance - The instance of the object.
 */
function initPostProcessor(instance) {
        
    instance.postprocessor = null;

    if(!instance || !instance.renderer || !instance.postprocessorEnabled) {
        return;
    }

    instance.postprocessor = {};

    const composer = new EffectComposer(instance.renderer);
    instance.postprocessor.composer = composer;

    /*
        `WebGLRenderer`'s `antialias` option only applies to the **default
        framebuffer**. When the post-processor is active the scene is rendered into
        an off-screen target, and the default framebuffer only receives the final
        full-screen pass -- which has no geometry edges to smooth. The effect was
        therefore invisible while the composer existed, however `setAntialiasingEnabled`
        rebuilt the renderer.

        Multisample the composer's own targets instead. Both are tagged because the
        passes swap between them; three resolves the multisampled buffer when the next
        pass samples it. This is independent of the context's `antialias` attribute,
        which is why it also works when the setting is changed at runtime.
    */
    if(instance.antialias) {
        composer.renderTarget1.samples = ANTIALIAS_SAMPLES;
        composer.renderTarget2.samples = ANTIALIAS_SAMPLES;
    }

    instance.postprocessor.render = new RenderPass(instance.scene, instance.activeCamera);
    composer.addPass(instance.postprocessor.render);

    if(instance.useDOFEffect) {
        if(instance.dofEffectType === "tiltshift") {
            // Use tilt-shift effect for Link's Awakening style DOF
            instance.postprocessor.tiltShift = new ShaderPass(TiltShiftShader);
            instance.postprocessor.tiltShift.uniforms.resolution.value.set(instance.lastWidth, instance.lastHeight);
            
            // Set default tilt-shift parameters
            instance.postprocessor.tiltShift.uniforms.focusHeight.value = 0.5;  // Center focus
            instance.postprocessor.tiltShift.uniforms.focusWidth.value = 0.3;   // Focus area width
            
            // Scale blur amount with render scale to maintain consistent appearance
            const baseBlurAmount = 3.0;
            instance.postprocessor.tiltShift.uniforms.blurAmount.value = baseBlurAmount * instance.renderScale;

            composer.addPass(instance.postprocessor.tiltShift);
        } else {
            // Use traditional bokeh DOF effect (default)
            // Calculate focus distance based on center position distance from camera
            const focusDistance = Math.sqrt(
                Math.pow(instance.centerPosition.x * 2, 2) + 
                Math.pow(instance.centerPosition.y * 2, 2) + 
                Math.pow(instance.centerPosition.z * 2, 2)
            ) || instance.radius * 0.7;

            instance.postprocessor.bokeh = new BokehPass(instance.scene, instance.activeCamera, {
                focus: focusDistance,
                aperture: instance.apertureRatio || 0.05,    // Use existing aperture ratio or default
                maxblur: 0.02,                               // Slightly more blur
                width: instance.lastWidth,
                height: instance.lastHeight
            } );

            composer.addPass(instance.postprocessor.bokeh);
        }
    }

    const outlinePass = new OutlinePass(new Vector2(instance.lastWidth, instance.lastHeight), instance.scene, instance.activeCamera);
    instance.postprocessor.outline = outlinePass;
    composer.addPass(instance.postprocessor.outline);

    if(instance.filmMode) {
        instance.postprocessor.film = new FilmPass(instance.filmStrength || 0.10, instance.filmModeBW);
        composer.addPass(instance.postprocessor.film, 1);
    }

    const gammaCorrection = new ShaderPass(GammaCorrectionShader);
    composer.addPass(gammaCorrection);
    
    setInstanceSize(instance);

    instance.activeCamera.updateMatrix();
    instance.shouldRender = true;

    updateFOVCamera(instance);
}

function checkHits(hits, ignoreId) {
    if(hits && hits.length > 0) {

        for(let i = 0; i < hits.length; i++) {
            const hit = hits[i];

            if(!hit.object) {
                continue;
            }

            if(ignoreId && hit.object.s3dob && ignoreId == hit.object.s3dob) {
                continue;
            }

            if(hit.object.isDisposed) {
                continue;
            }

            if(hit.object.type == "circle") {
                const dist = distBetweenPoints(hit.point.x / 2, hit.point.y / 2, hit.object.x, hit.object.y);

                if(dist > hit.object.radius) {
                    continue;
                }
            }

            if(!chkHoverVec) {
                chkHoverVec = new Vector3(0,0,0);
            }

            if(!chkHoverVexAlt) {
                chkHoverVexAlt = new Vector3(0,0,0);
            }

            chkHoverVec.copy(hit.point);
            chkHoverVec.divideScalar(2).floor().multiplyScalar(2).addScalar(1);

            if(hit.face && hit.face.normal) {
                chkHoverVexAlt.copy(hit.point).add(hit.face.normal);
                chkHoverVexAlt.divideScalar(2).floor().multiplyScalar(2).addScalar(1);
            } else {
                chkHoverVexAlt.copy(hit.point);
                chkHoverVexAlt.divideScalar(2).floor().multiplyScalar(2).addScalar(1);
                
            }

            let instId = null;

            if(hit.instanceId != undefined) {
                instId = hit.instanceId;
            }

            return {
                x: Math.floor(chkHoverVec.x / 2),
                y: Math.floor(chkHoverVec.z / 2),
                z: Math.floor(chkHoverVec.y / 2),
                obj: hit.object,
                alt: {
                    x: Math.floor(chkHoverVexAlt.x / 2),
                    y: Math.floor(chkHoverVexAlt.z / 2),
                    z: Math.floor(chkHoverVexAlt.y / 2)
                },
                abs: {
                    x: hit.point.x / 2,
                    y: hit.point.z / 2,
                    z: hit.point.y / 2
                },
                instID: instId
            };
        }
    }

    return null;
}

function resetObjectCameraPosition(instance, obj) {

    if(!obj || !instance) {
        return;
    }

    obj.cameraTarget.x = 1;
    obj.cameraTarget.y = 0;
    obj.cameraTarget.z = 0;

    obj.cameraPosition.x = 1;
    obj.cameraPosition.y = instance.followCameraZOffset;
    obj.cameraPosition.z = -instance.followCameraDistance;

    let use = obj.mesh;

    if(!use) {
        use = obj.object;
    }

    if(!use) {
        return;
    }

    use.localToWorld(obj.cameraTarget);
    use.localToWorld(obj.cameraPosition);
}

/**
 * @param {Scroll3dEngine} instance - The instance of the object.
 */
function updateFOVCamera(instance) {
    if(instance.postprocessor && instance.postprocessor.bokeh) {
        instance.postprocessor.bokeh.uniforms.focus.value = instance.radius + instance.focusMod;
        instance.postprocessor.bokeh.uniforms.aperture.value = normalizeAperture(instance.apertureRatio);
    }

    if(instance.activeCamera == instance.orthoCamera) {
        const width  = instance.lastWidth;
        const height = instance.lastHeight;
        const aspect = width / height;

        // Use a more appropriate scale factor for orthographic view
        // This prevents culling when zoomed in close
        const scale = Math.max(instance.radius / 4, 1); // Minimum scale of 1 to prevent too small frustum
        const halfH = scale;
        const halfW = halfH * aspect;

        instance.activeCamera.left   = -halfW;
        instance.activeCamera.right  =  halfW;
        instance.activeCamera.top    =  halfH;
        instance.activeCamera.bottom = -halfH;

        instance.activeCamera.updateProjectionMatrix();
    }
}

function getLinearColorSpline(colorFirst, colorSecond) {
    const aploineName = colorFirst + "x" + colorSecond;

    if(splineRetentions[aploineName]) {
        return splineRetentions[aploineName];
    }

    const cSpline = new LinearSpline((t, a, b) => {
        const c = a.clone();
        return c.lerp(b, t);
    });

    cSpline.AddPoint(0.0, new Color(colorFirst));
    cSpline.AddPoint(1.0, new Color(colorSecond));

    splineRetentions[aploineName] = cSpline;

    return cSpline;
}

function getLinearAlphaSline(alpha) {
    const aploineName = "asplinex" + alpha;

    if(splineRetentions[aploineName]) {
        return splineRetentions[aploineName];
    }

    if(splineRetentions[aploineName]) {
        return splineRetentions[aploineName];
    }

    const aSpline = new LinearSpline((t, a, b) => {
        return a + t * (b - a);
    });

    aSpline.AddPoint(0.0, 0.0);
    aSpline.AddPoint(0.1, alpha);
    aSpline.AddPoint(0.6, alpha);
    aSpline.AddPoint(1.0, 0.0);

    splineRetentions[aploineName] = aSpline;

    return aSpline;
}

function addParticleSystem(instance,imageFile,blending) {

    const systemName = imageFile + ":" + blending;

    const systemParams = {
        image: imageFile,
        scene: instance.scene,
        camera: instance.activeCamera,
        blending: blending
    };

    instance.particleSystems[systemName] = new ParticleSystem(systemParams);
}

function getNewParticle(options) {

    let particle = null;

    if(globalParticleRecycling.length > 0) {
        particle = globalParticleRecycling.pop();
    }

    if(!particle) {
        particle = new Particle();
    }

    particle.position = options.position;
    particle.size = options.size;
    particle.colour = options.colour;
    particle.colorSpline = options.colorSpline;
    particle.alpha = options.alpha;
    particle.alpheSpline = options.alpheSpline;
    particle.life = options.life;
    particle.maxLife = options.maxLife;
    particle.rotation = options.rotation;
    particle.velocity = options.velocity;

    return particle;
}

function clearLighting(instance) {

    if(instance.ambientLight) {
        removeObjectFromThree(instance, instance.ambientLight, true);
        instance.ambientLight = null;
    }

    if(instance.directionalLight) {
        removeObjectFromThree(instance, instance.directionalLight, true);
        instance.directionalLight = null;
    }

    if(instance.hemisphereLight) {
        removeObjectFromThree(instance, instance.hemisphereLight, true);
        instance.hemisphereLight = null;
    }

    if(instance.skydome) {
        removeObjectFromThree(instance, instance.skydome, true);
        instance.skydome = null;
    }

    if(instance.stardome) {
        removeObjectFromThree(instance, instance.stardome, true);
        instance.stardome = null;
    }

    if(instance.sunSphere) {
        removeObjectFromThree(instance, instance.sunSphere, true);
        instance.sunSphere = null;
    }
}

function setInstanceLight(instance, color) {

    clearLighting(instance);

    const darkerColor = LightenDarkenColor(color, -120);

    instance.ambientLight = new AmbientLight(darkerColor, SUN_INTENSITY);
    instance.scene.add(instance.ambientLight);

    instance.directionalLight = new DirectionalLight(color, SUN_INTENSITY);
    instance.directionalLight.position.set(1, 0.75, 0.5).normalize();
    instance.directionalLight.castShadow = true;
    instance.scene.add(instance.directionalLight);
}

function addSkyObjects(instance) {

    clearLighting(instance);

    // sun sphere
    if(instance.showSun) {
        if(!globalSunGeo) {
            globalSunGeo = new SphereGeometry(40,32,32);
        }

        instance.sunSphere = new Mesh(
            globalSunGeo,
            new MeshBasicMaterial({
                color: instance.sunColor, 
                fog: false 
            })
        );

        instance.scene.add(instance.sunSphere);
    }

    // hemisphere light
    instance.hemisphereLight = new HemisphereLight(instance.sunColor, instance.skyBottomColor, (instance.hemiBrightness * 2.4));
    instance.hemisphereLight.position.set(0, 50, 0);
    instance.scene.add(instance.hemisphereLight);
    
    // directional light
    instance.directionalLight = new DirectionalLight(instance.sunColor, SUN_INTENSITY);
    instance.directionalLight.castShadow = true;
    instance.directionalLight.target = instance.centerObject;
    instance.scene.add(instance.directionalLight);

    if(!instance.skydome && !instance.noSky) {
        // sky dome 
        let uniforms = {
            "topColor": { value: new Color(instance.skyTopColor) },
            "bottomColor": { value: new Color(instance.skyBottomColor) },
            "offset": { value: 33 }, //33
            "exponent": { value: 0.6 } // 0.6
        };

        let skyGeo = new SphereGeometry( 4000, 32, 15 );
        let skyMat = new ShaderMaterial( {
            uniforms: uniforms,
            vertexShader: skyVertexShader(),
            fragmentShader: skyFragmentShader(),
            side: BackSide
        } );

        instance.skydome = new Mesh(skyGeo, skyMat );
        instance.scene.add(instance.skydome);
    }
    

    

    // star dome 
    if(instance.starTexture && !instance.stardome) {
        let starTex = TEXTURE_LOADER.load(instance.starTexture);

        if(starTex) {
            starTex.colorSpace = USE_COLORSPACE;

            let starGeo = new SphereGeometry( 3900, 32, 15 );
            let starMat = new MeshBasicMaterial( {
                map: starTex,
                side: BackSide, 
                fog: false,
                transparent: true,
                opacity: 1
            } );

            instance.stardome = new Mesh( starGeo, starMat );
            instance.scene.add(instance.stardome);
        }
    }

    setupFog(instance);

    normalizeSunPosition(instance);
}

function normalizeSunPosition(instance) {
    if(instance.directionalLight) {
        let cpX = instance.centerPosition.x;
        let cpY = instance.centerPosition.y;
        let cpZ = instance.centerPosition.z;

        let pointRad = 700;

        if(instance.toyModeEnabled) {
            cpY -= 14;
            pointRad = 50;
        } else {
            cpY += instance.sunYoffset;
        }


        let point = getPoint(cpX, cpZ, pointRad, degreesToRadians(instance.sunAngle));

        cpX = point[0];
        cpZ = point[1];

        cpX *= 2;
        cpY *= 2;
        cpZ *= 2;

        instance.directionalLight.position.set(cpX, cpZ, cpY);

        if(instance.sunSphere) {
            instance.sunSphere.position.set(cpX, cpZ, cpY);
        }

        if(instance.noAutoBrightness) {
            if(instance.hemiBrightness > 0) {
                instance.directionalLight.castShadow = true;
                instance.directionalLight.intensity = SUN_INTENSITY;
            } else {
                instance.directionalLight.intensity = 0;
                instance.directionalLight.castShadow = false;
            }
        } else {
            if(!instance.skydome && instance.stardome) {
                instance.directionalLight.castShadow = true;
                instance.directionalLight.intensity = SUN_INTENSITY;
            } else {
                if(instance.sunAngle < 0 || instance.sunAngle >= 184) {
                    instance.directionalLight.castShadow = false;
                    instance.directionalLight.intensity = 0;
                } else {
                    instance.directionalLight.castShadow = true;
                    instance.directionalLight.intensity = SUN_INTENSITY;
                }
            }
        }

        instance.directionalLight.shadow.camera.near = 0.1;
        instance.directionalLight.shadow.camera.far = 1600;

        let sizeOut = instance.radius;

        // In orthographic mode, the shadow camera needs to match the visible area
        if(instance.activeCamera == instance.orthoCamera) {
            // Match the orthographic camera's frustum calculation
            const width  = instance.lastWidth;
            const height = instance.lastHeight;
            const aspect = width / height;
            const scale = Math.max(instance.radius / 4, 1);
            
            // Add extra margin to ensure shadows aren't cut off at screen edges
            const margin = 1.5;
            const halfH = scale * margin;
            const halfW = halfH * aspect;
            
            instance.directionalLight.shadow.camera.left = -halfW;
            instance.directionalLight.shadow.camera.right = halfW;
            instance.directionalLight.shadow.camera.top = halfH;
            instance.directionalLight.shadow.camera.bottom = -halfH;
        } else {
            // Perspective mode shadow camera sizing
            if(instance.toyModeEnabled) {
                sizeOut = Math.round(instance.radius * 1.5);
            } else {
                // Increased from 0.75 to 1.2 to prevent shadow culling when zoomed in
                sizeOut = Math.round(instance.radius * 1.2);
            }

            // Ensure minimum shadow camera size to prevent culling at high zoom levels
            sizeOut = Math.max(sizeOut, 50);

            instance.directionalLight.shadow.camera.left = -sizeOut;
            instance.directionalLight.shadow.camera.right = sizeOut * instance.sizeOutMultiplier;
            instance.directionalLight.shadow.camera.top = sizeOut * instance.sizeOutMultiplier;
            instance.directionalLight.shadow.camera.bottom = -sizeOut;
        }

        instance.centerObject.position.set(
            instance.centerPosition.x * 2,
            instance.centerPosition.z * 2,
            instance.centerPosition.y * 2
        );

        // Make the directional light target the current center position
        // This ensures shadows follow the camera in orthographic mode
        instance.directionalLight.target = instance.centerObject;
        instance.directionalLight.target.updateMatrixWorld();

        instance.directionalLight.shadow.camera.updateProjectionMatrix();

        // Enhanced shadow map settings to reduce chunk seam artifacts
        if(instance.enhancedShadowQuality) {
            instance.directionalLight.shadow.mapSize.width = instance.shadowMapSize;
            instance.directionalLight.shadow.mapSize.height = instance.shadowMapSize;
            
            // Per-material bias: Always zero for global, chunks get custom materials with bias
            if(instance.usePerMaterialShadowBias) {
                instance.directionalLight.shadow.bias = 0; // Global shadow bias zero
            } else {
                // Dynamic bias: Use terrain bias for chunk seams, zero bias for characters
                instance.directionalLight.shadow.bias = instance.useTerrainShadowBias ? -0.0005 : 0;
            }
            
            instance.directionalLight.shadow.normalBias = 0.01;     // Smooth normal-based bias for better edges
        } else {
            instance.directionalLight.shadow.bias = 0; // Always zero for default mode
        }

        if(instance.hemisphereLight) {

            let useHemiIntensity = (instance.hemiBrightness * 0.55) + 0.2;

            if(!instance.noAutoBrightness) {
                if(!instance.skydome && instance.stardome) {
                    useHemiIntensity = instance.hemiBrightness * 0.75;
                } else {
                    if(instance.sunAngle < 0 || instance.sunAngle > 180) {
                        useHemiIntensity = instance.hemiBrightness * 0.5;
                    } else {
                        useHemiIntensity = instance.hemiBrightness * 0.75;
                    }
                }
            }


            instance.hemisphereLight.intensity = useHemiIntensity;
        }

        let stardomeOpacity = 0;

        // straight noon is 90

        if(instance.skydome && instance.stardome) {
            

            if(instance.sunAngle > 0 && instance.sunAngle < 180) {
                stardomeOpacity = 0;
            } else {
                stardomeOpacity = 1;
            }

            
            if(instance.sunAngle >= 181 && instance.sunAngle <= 184) {
                const diff = 184 - instance.sunAngle;
                stardomeOpacity = 1 - (diff / 3);

            }

            if(instance.sunAngle <= 360 && instance.sunAngle >= 356) {
                const diff = 360 - instance.sunAngle;
                stardomeOpacity = (diff / 3);
            }

            
            if(instance.sunAngle < 356 && instance.sunAngle > 184) {
                stardomeOpacity = 1;
            }

            if(stardomeOpacity < 0) {
                stardomeOpacity = 0;
            }

            if(stardomeOpacity > 1) {
                stardomeOpacity = 1;
            }
            
            let nightTime = false;

            if(stardomeOpacity < 1) {
                instance.stardome.material.transparent = true;
                instance.stardome.material.opacity = stardomeOpacity;
            } else {
                instance.stardome.material.transparent = false;
                instance.stardome.material.opacity = 1;

                nightTime = true;
            }
            
            if(nightTime != instance.lastNight) {
                setupFog(instance);
                instance.lastNight = nightTime;
            }
        } else {
            if(instance.stardome) {
                instance.stardome.material.transparent = false;
                instance.stardome.material.opacity = 1;

                if(!instance.lastNight) {
                    setupFog(instance);
                    instance.lastNight = true;
                }
            }
        }

        syncNightOnlyObjectLightState(instance);
        syncAutoVPPLightState(instance);

    }

    
}

function isSunDownForVPPLights(instance) {
    if(!instance) {
        return false;
    }

    return instance.sunAngle <= 0 || instance.sunAngle >= 180;
}

function shouldAutoToggleVPPLights(instance) {
    if(!instance || !instance.autoToggleVPPLightsWithSun) {
        return false;
    }

    // Only engage this optimization for scenes using a sun and night sky texture.
    return instance.showSun && !!instance.starTexture;
}

function shouldRenderVPPLights(instance) {
    if(!shouldAutoToggleVPPLights(instance)) {
        return true;
    }

    return isSunDownForVPPLights(instance);
}

function shouldRenderNightOnlyObjectLights(instance) {
    if(!instance) {
        return true;
    }

    // Tie to the same sun + night sky setup, but do not require
    // auto VPP light toggling to be enabled.
    if(!instance.showSun || !instance.starTexture) {
        return true;
    }

    return isSunDownForVPPLights(instance);
}

function syncAutoVPPLightState(instance, forceRefresh = false) {
    if(!instance) {
        return;
    }

    const lightsOn = shouldRenderVPPLights(instance);

    if(!forceRefresh && instance.autoVPPLightsAreOn === lightsOn) {
        return;
    }

    instance.autoVPPLightsAreOn = lightsOn;

    syncNightOnlyObjectLightState(instance);

    for(let objid in instance.objects) {
        const obj = instance.objects[objid];
        initVPPLightsAndEmitters(obj);
    }
}

function applyNightOnlyLightObjectState(obj) {
    if(!obj || obj.isDisposed || !obj.object) {
        return;
    }

    if(obj.type != "pointlight" && obj.type != "fakelight") {
        return;
    }

    if(!obj.nightOnly) {
        obj.object.visible = true;
        return;
    }

    obj.object.visible = shouldRenderNightOnlyObjectLights(obj.instance);
}

function syncNightOnlyObjectLightState(instance, forceRefresh = false) {
    if(!instance) {
        return;
    }

    const lightsOn = shouldRenderNightOnlyObjectLights(instance);

    if(!forceRefresh && instance.nightOnlyObjectLightsAreOn === lightsOn) {
        return;
    }

    instance.nightOnlyObjectLightsAreOn = lightsOn;

    for(let objid in instance.objects) {
        const obj = instance.objects[objid];

        if(!obj || !obj.nightOnly) {
            continue;
        }

        if(obj.type == "pointlight" || obj.type == "fakelight") {
            applyNightOnlyLightObjectState(obj);
        }
    }
}

function normalizeWaterPosition(instance) {
    if(instance && instance.waterPlane) {
        instance.waterPlane.position.set(instance.centerPosition.x * 2, instance.waterPosition * 2, instance.centerPosition.y * 2);
    }
}

function LightenDarkenColor(color, amount) {
    const rgb = hexToRGB(color);

    rgb.r += amount;
    rgb.g += amount;
    rgb.b += amount;

    for(let key in rgb) {
        if(rgb[key] < 0) {
            rgb[key] = 0;
        }

        if(rgb[key] > 255) {
            rgb[key] = 255;
        }
    }

    return rgbToHex(rgb.r, rgb.g, rgb.b);
}

function getSnowParticleTexture() {

    if(commonParticleTextures.snow) {
        return commonParticleTextures.snow;
    }

    let pCan = document.createElement("canvas");
    let pCon = pCan.getContext("2d");

    let size = 100;

    pCan.height = size * 4;
    pCan.width = size * 4;

    let halfSize = size / 2 ;

    pCon.lineWidth = 10;
    pCon.lineCap = "round";
    pCon.fillStyle = "rgba(255, 255, 255, 0.25)";
    pCon.strokeStyle = "#FFFFFF";

    pCon.translate(size * 2,size * 2);
    for(var count = 0; count < 6; count++) {
        pCon.save();

        drawSnowSegment(pCon, halfSize, halfSize * 0.4);
        drawSnowSegment(pCon, halfSize, halfSize * 0.8);
        drawSnowSegment(pCon, halfSize, 0);

        pCon.restore();			
        pCon.rotate(π/3);
    }

    let data = pCan.toDataURL("image/png",1);

    commonParticleTextures.snow = data;

    return data;
}

function setHudCanvasPosition(instance) {
    if(instance.currentHudCanvasTexture) {
        if(instance.vrSession) {
            instance.currentHudCanvasMesh.position.z = -1.4;
        } else {

            const ratio = instance.lastHeight / instance.lastWidth;
            let useZ = -(0.75 + ratio);

            if(useZ > -1.2) {
                useZ = -1.2;
            }

            instance.currentHudCanvasMesh.position.z = useZ;
        }
    }
}

function initVPPLightsAndEmitters(worldObject) {

    if(!worldObject || !worldObject.object || !worldObject.instance) {
        return;
    }

    const instance = worldObject.instance;

    const meshName = worldObject.vppMeshNameRef;

    if(!meshName) {
        return;
    }

    // first remove all existing lights and emitters 
    for(let i = 0; i < worldObject.lights.length; i++) {
        const lOb = worldObject.lights[i];

        worldObject.object.remove(lOb.pl);

        if(lOb.pl.dispose) {
            lOb.pl.dispose();
        }

        lOb.pl = null;
    }

    worldObject.lights = [];

    const lights = vppLightsRef[meshName];
    
    // eslint-disable-next-line no-unused-vars
    const emitters = vppEmittersRef[meshName];

    const scale = worldObject.scale * worldObject.instance.vppRatio;

    const allowVPPLights = shouldRenderVPPLights(instance);

    if(lights && lights.length > 0 && allowVPPLights && (instance.dynamicLighting || instance.useVPPFakeLights)) {

        for(let i = 0; i < lights.length; i++) {
            const ld = lights[i];

            const lightX = (ld.x * scale) - worldObject.width;
            const lightZ = (ld.z * scale) - worldObject.width;
            const lightY = (ld.y * scale);

            if(instance.dynamicLighting) {
                const rad = (ld.r * scale) * 3.14;

                const light = new PointLight(ld.c, ld.i * 12, rad, 1);
            
                light.position.x = lightX + rad;
                light.position.z = lightZ + rad;
                light.position.y = lightY + rad;

                worldObject.object.add(light);

                const lOb = {
                    def: ld,
                    pl: light
                };

                worldObject.lights.push(lOb);
            } else {
                const rad = Math.max(0.25, (ld.r / 8) * scale);
                const intensity = MathUtils.clamp(ld.i, 0.4, 8);
                const rgb = hexToRGB(ld.c);
                const transparentEdge = "rgba(" + rgb.r + ", " + rgb.g + ", " + rgb.b + ", 0)";

                const coreTx = getRadialTexture(LightenDarkenColor(ld.c, 35), transparentEdge);
                const haloTx = getRadialTexture(ld.c, transparentEdge);

                const fakeLight = new Group();
                fakeLight.position.set(lightX, lightY, lightZ);

                const layerConfigs = [
                    { map: coreTx, scale: 0.7, opacity: 0.12 },
                    { map: haloTx, scale: 1.35, opacity: 0.09 },
                    { map: haloTx, scale: 2.1, opacity: 0.05 }
                ];

                for(let layer = 0; layer < layerConfigs.length; layer++) {
                    const cfg = layerConfigs[layer];
                    const spriteMaterial = new SpriteMaterial({
                        map: cfg.map,
                        blending: AdditiveBlending,
                        transparent: true,
                        opacity: MathUtils.clamp(cfg.opacity * intensity, 0.04, 0.45),
                        fog: false,
                        depthWrite: false,
                        depthTest: true,
                        alphaTest: 0.01,
                        toneMapped: false
                    });

                    const spr = new Sprite(spriteMaterial);
                    const layerSize = rad * cfg.scale;
                    spr.scale.set(layerSize, layerSize, layerSize);
                    spr.position.y = layer * 0.01;
                    spr.renderOrder = 2;
                    fakeLight.add(spr);
                }

                worldObject.object.add(fakeLight);

                const lOb = {
                    def: ld,
                    pl: fakeLight
                };

                worldObject.lights.push(lOb);

                
            }

            
        }
    }

}

function rebuildInstanceRenderer(instance) {

    if(instance.renderer) {
        instance.renderer.setAnimationLoop(null);
    }

    instance.postprocessor = null;
    instance.renderer = null;

    instance.vrController0 = null;
    instance.vrController1 = null;

    if(instance.vrCamHolder) {
        instance.vrCamHolder.clear();
        instance.vrCamHolder.add(instance.activeCamera);
    }

    const rendererOptions = {
        antialias: instance.antialias, 
        alpha: true, 
        preserveDrawingBuffer: true
    };

    if(instance.canvas) {
        rendererOptions.canvas = instance.canvas;
    }

    instance.renderer = new WebGLRenderer(rendererOptions);
    
    
    // Adaptive pixel ratio based on device and performance
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const adaptivePixelRatio = isMobile ? Math.min(window.devicePixelRatio, 2) : window.devicePixelRatio;
    instance.renderer.setPixelRatio(adaptivePixelRatio);
    instance.renderer.autoClear = false;

    instance.renderer.outputColorSpace = USE_COLORSPACE;
    //instance.renderer.physicallyCorrectLights = true;
    // Avoid deprecated/double-encoding path that can darken offscreen targets
    // instance.renderer.gammaOutput = true;

    if(instance.xr) {
        instance.renderer.xr.enabled = instance.xr;
        
        initController(instance, 0);
        initController(instance, 1);
    }

    instance.renderer.setAnimationLoop(function(t) {
        handleInstanceRender(instance, t);
    });

    if(instance.shadows) {
        instance.renderer.shadowMap.enabled = true;
    } else  {
        instance.renderer.shadowMap.enabled = false;
    }

    instance.renderer.shadowMap.autoUpdate = true;

    initPostProcessor(instance);

    if(!instance.canvas) {
        instance.canvas = instance.renderer.domElement;
        instance.holder.appendChild(instance.canvas);
    }

    if(instance.firstSetup) {
        instance.canvas.instanceId = instance.id;
        instance.canvas.style.pointerEvents = "none";

        instance.touchOverlay = document.createElement("canvas");
        instance.holder.appendChild(instance.touchOverlay);

        instance.touchOverlay.width = instance.holder.offsetWidth;
        instance.touchOverlay.height = instance.holder.offsetHeight;

        instance.touchOverlay.style.position = "absolute";
        instance.touchOverlay.style.top = "0px";
        instance.touchOverlay.style.left = "0px";

        instance.touchOverlay.style.width = "100%";
        instance.touchOverlay.style.height = "100%";

        instance.canvas.ontouchstart = function(e){e.preventDefault();};
        instance.canvas.ontouchend = function(e){e.preventDefault();};
        instance.canvas.ontouchcancel = function(e){e.preventDefault();};
        instance.canvas.ontouchmove = function(e){e.preventDefault();};

        handleInput({
            element: instance.canvas,
            down: onDown,
            move: onMove,
            up: onUp
        });

        instance.canvas.addEventListener("wheel", onMouseWheel);
        instance.canvas.addEventListener("contextmenu",function(e){
            e.preventDefault();
        });

        instance.canvas.style.display = "block";
        instance.canvas.style.margin = "0px auto";

        instance.firstSetup = false;
    }

    setInstanceSize(instance);

    instance.renderer.getContext().canvas.addEventListener("webglcontextlost", function() {
        instance.contextLost = true;
    });

    instance.renderer.getContext().canvas.addEventListener("webglcontextrestored", function() {
        if(instance.contextLost) {
            instance.contextLost = false;
            rebuildInstanceRenderer(instance);
        }
        
    });
}

function zeroOutCameraPosition(instance) {
    instance.cameraVector.x = 0;
    instance.cameraVector.y = 0;
    instance.cameraVector.z = 0;

    instance.camera.position.x = 0;
    instance.camera.position.y = 0;
    instance.camera.position.z = 0;

    instance.camera.rotation.x = 0;
    instance.camera.rotation.y = 0;
    instance.camera.rotation.z = 0;
}

function getHexForFace(face) {
    if(face == 0) {
        return 0xff0000;
    }

    if(face == 1) {
        return 0x660000;
    }

    if(face == 2) {
        return 0x00ff00;
    }

    if(face == 3) {
        return 0x006600;
    }

    if(face == 4) {
        return 0x0000ff;
    }

    return 0x000066;
}

function buildInteractionResult(instance, pointer, hitPosition, x, y, type) {
    let hitObj = null;

    if(hitPosition.obj && hitPosition.obj != instance.plane) {

        let testObj = hitPosition.obj;

        if(!hitPosition.instID) {
            if(!testObj.s3dob && testObj.traverseAncestors) {

                const base = testObj;
                testObj = null;

                base.traverseAncestors(function(parent) {

                    if(testObj) {
                        return;
                    }

                    if(parent.s3dob) {
                        testObj = parent;
                    }
                });
            }
        }
        

        
        /*
        if(testObj.parent && testObj.parent.type == "Group") {
            testObj = testObj.parent;
        }*/
        
        // first check vpp instances
        if(hitPosition.instID != null) {
            for(let instid in instance.vppInstances) {
                const vppInst = instance.vppInstances[instid];

                if(vppInst.mesh == testObj) {

                    const instIdx = vppInst.items[hitPosition.instID];

                    if(instIdx) {

                        const obj = instance.objects[instIdx];

                        if(obj) {
                            hitObj = {
                                id: obj.id,
                                x: obj.x,
                                y: obj.y,
                                z: obj.z,
                                raw: obj
                            };

                            break;
                        }

                        
                    }

                    
                }
            }
        }
        

        if(!hitObj) {
            for(let objid in instance.objects) {


                const obj = instance.objects[objid];

                if(obj.mesh == testObj) {
                    hitObj = {
                        id: objid,
                        x: obj.x,
                        y: obj.y,
                        z: obj.z,
                        raw: obj
                    };

                    // or some other instance object
                    if(hitPosition.instID != null && obj.type == "instancecube") {
                        const instIdx = obj.instancePositions[hitPosition.instID];

                        if(instIdx) {
                            hitObj.x = instIdx.x;
                            hitObj.y = instIdx.y;
                            hitObj.z = instIdx.z;
                        }
                    }

                    break;
                }
                
            }
        }

    }

    return {
        x: hitPosition.x,
        y: hitPosition.y,
        z: hitPosition.z,
        type: type,
        actualX: x,
        actualY: y,
        altX: hitPosition.alt.x,
        altY: hitPosition.alt.y,
        altZ: hitPosition.alt.z,
        obj: hitObj,
        pd: pointer.down,
        absX: hitPosition.abs.x,
        absY: hitPosition.abs.y,
        absZ: hitPosition.abs.z
    };
}

// Model dimensions are identical for every spawn of the same model variant + scale,
// so measure once instead of traversing the whole hierarchy on each spawn.
const bmBoundsCache = new Map();

/** Footprint and tallness from a mesh object's measured (already scaled) size. */
function setMeshObjectBounds(worldObject, size) {
    worldObject.rawTallness = size.y;

    if(worldObject.isSymmetrical) {
        worldObject.width = Math.ceil(size.x / 2);
        worldObject.height = Math.ceil(size.z / 2);

        //for vpp, normalize w and h
    
        if(worldObject.width > worldObject.height) {
            worldObject.height = worldObject.width;
        }

        if(worldObject.height > worldObject.width) {
            worldObject.width = worldObject.height;
        }
    } else {

        worldObject.width = size.x / 2;
        worldObject.height = size.z / 2;
    }

    worldObject.width *= worldObject.scale;
    worldObject.height *= worldObject.scale;
}

// Parts smaller than this fraction of the model radius contribute nothing visible
// to the shadow pass, so they are excluded from it.
const BM_SHADOW_MIN_RATIO = 0.12;

/**
 * Measures a mesh hierarchy after forcing the current root scale into every
 * descendant's world matrix.
 *
 * bmloader bakes rigid child transforms (matrixAutoUpdate=false), and
 * Box3.setFromObject only recomputes a child when its matrixWorldNeedsUpdate is
 * set. Immediately after mesh.scale changes that flag is still false, so the box
 * reflects the model before the scale was applied. Measuring the unscaled size
 * and then dividing by the scale inflates the radius used below to cull small
 * shadow casters.
 */
function measureScaledMeshSize(mesh) {
    mesh.updateMatrixWorld(true);

    const box = new Box3().setFromObject(mesh);
    const size = new Vector3();

    box.getSize(size);

    return size;
}

function finishInitMeshObject(worldObject) {

    worldObject.mesh.scale.set(worldObject.scale, worldObject.scale, worldObject.scale);

    const boundsKey = (worldObject.mesh.bmDat && worldObject.mesh.bmDat.cacheKey)
        ? worldObject.mesh.bmDat.cacheKey + ":" + worldObject.scale
        : null;

    let size = boundsKey ? bmBoundsCache.get(boundsKey) : null;
    let rawCenterY = 0;

    if(!size) {
        const box = new Box3().setFromObject(worldObject.mesh);

        size = new Vector3();
        box.getSize(size);
        rawCenterY = box.min.y + (size.y / 2);

        if(boundsKey) {
            bmBoundsCache.set(boundsKey, size);
        }
    }

    // Voxel models are exported bottom-anchored, so normalizeObjectPosition needs
    // the box center to place their base on the requested z. Cache it here while
    // the box is already being measured rather than rebuilding it on every move.
    if(worldObject.subType == "vpp") {
        worldObject.rawCenterY = rawCenterY;
    }

    setMeshObjectBounds(worldObject, size);

    let shouldCast = true;
    let shouldReceive = true;

    worldObject.mesh.castShadow = shouldCast;
    worldObject.mesh.receiveShadow = shouldReceive;

    const cullSmallShadows = worldObject.subType == "bm";
    let modelRadius = (size.length() / 2) / (worldObject.scale || 1);

    if(cullSmallShadows) {
        // The size measured above may predate the root scale (see
        // measureScaledMeshSize), which would inflate this radius and cull most
        // of a character's body from the shadow pass.
        const scaledSize = measureScaledMeshSize(worldObject.mesh);
        modelRadius = (scaledSize.length() / 2) / (worldObject.scale || 1);
    }

    if(worldObject.mesh.children) {
        worldObject.mesh.traverse(function(child) {

            let partCasts = shouldCast;
            let partReceives = shouldReceive;

            if(cullSmallShadows) {
                partCasts = false;
                partReceives = false;

                if(child.isMesh && child.geometry) {
                    if(!child.geometry.boundingSphere) {
                        child.geometry.computeBoundingSphere();
                    }

                    const sphere = child.geometry.boundingSphere;
                    const partScale = Math.max(child.scale.x, child.scale.y, child.scale.z);
                    const partRadius = sphere ? sphere.radius * partScale : modelRadius;

                    partCasts = shouldCast && partRadius >= modelRadius * BM_SHADOW_MIN_RATIO;
                    partReceives = shouldReceive && partRadius >= modelRadius * BM_SHADOW_MIN_RATIO;
                }
            }

            child.castShadow = partCasts;
            child.receiveShadow = partReceives;

            
            if(child.material && worldObject.instance.toyModeEnabled) {
                if(child.material.userData && child.material.userData.__bmShared) {
                    child.material = child.material.clone();
                    child.material.userData.__bmShared = false;
                }

                child.material.emissive = new Color(0x111111); // Subtle glow
                child.material.emissiveIntensity = 0.5; // Adjust intensity for better visibility
                child.material.shininess = 400;
            }
        });
    }
    
    // vpp/voxel models are exported corner-anchored (min corner at local origin), not
    // centered. The instanced batch path compensates by calling geometry.center() once
    // on the shared buffer (setupVPPInstanceObject); a standalone (blockInstancing)
    // mesh needs the same treatment done once here, or it swings off-center when
    // rotated (rotation happens around obj.object's origin, not the model's visual
    // center) instead of spinning in place, and the wrapper's tile-centering math
    // (which assumes a centered model, see normalizeObjectPosition) is thrown off.
    if(worldObject.subType == "vpp" && !worldObject.isSymmetrical) {
        let box = new Box3().setFromObject(worldObject.mesh);
        let center = new Vector3();
        box.getCenter(center);
        worldObject.mesh.position.sub(center);
    }

    worldObject.object.add(worldObject.mesh);

    normalizeObjectPosition(worldObject);
}

function getCubeGeometry(w, h, slope = false) {

    let sl = 0;

    if(slope) {
        sl = 1;
    }

    const geoName = "cg:" + w + ":" + h + ":" + sl;

    if(commonCubeGeos[geoName]) {
        return commonCubeGeos[geoName];
    }

    const totalW = w * 2;
    const totalH = h * 2;

    const geo = new BoxGeometry(totalW, totalH, totalW);

    commonCubeGeos[geoName] = geo;

    return geo;
}

// Builds a real-width line material using three's LineMaterial (Line2/LineSegments2).
// Unlike LineBasicMaterial/LineDashedMaterial, linewidth here is honored in actual
// screen pixels by the GPU (rendered as camera-facing quad strips), so borders stay
// visible at any zoom. Resolution must be set per-material and updated on resize.
function getLineMaterial(instance,color,width,dashed,resolution,role) {
    let dashName = "nodash";

    if(dashed) {
        dashName = "dash";
    }

    if(!role) {
        role = "";
    }

    let matName = "linemat." + color + "." + width + "." + dashName + "." + role;

    if(instance.lineMaterials.has(matName)) {
        const cached = instance.lineMaterials.get(matName);

        if(resolution && cached.resolution) {
            cached.resolution.set(resolution.x, resolution.y);
        }

        return cached;
    }

    let matOptions = {};

    matOptions.color = color;
    matOptions.linewidth = width; // in pixels for LineMaterial

    if(resolution) {
        matOptions.resolution = new Vector2(resolution.x, resolution.y);
    }

    let mat = null;

    if(dashed) {
        matOptions.dashed = true;
        matOptions.dashScale = 1;
        matOptions.dashSize = 0.25;
        matOptions.gapSize = 0.25;
    }

    mat = new LineMaterial(matOptions);

    // when a line is drawn as an outline stack (wide "under" copy + main "over"
    // copy of the same geometry), nudge their depths apart so the two coplanar
    // camera-facing strips don't z-fight where they overlap
    if(role == "under") {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = 1;
        mat.polygonOffsetUnits = 1;
    }

    if(role == "over") {
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = -1;
        mat.polygonOffsetUnits = -1;
    }

    // The instance owns cached line/fill materials; removing a preview owns only its geometry.
    instance.lineMaterials.set(matName, mat);

    return mat;
}

// Converts an array of Vector3 point pairs (segment list) into the
// LineSegmentsGeometry instanced format required by LineSegments2.
function buildLineSegmentsGeometry(points) {
    const positions = new Float32Array(points.length * 3);

    for(let i = 0; i < points.length; i++) {
        const p = points[i];

        positions[i * 3] = p.x;
        positions[i * 3 + 1] = p.y;
        positions[i * 3 + 2] = p.z;
    }

    const geo = new LineSegmentsGeometry();
    geo.setPositions(positions);

    return geo;
}

function text2D(text, params) {
    let canvas = document.createElement("canvas");

    canvas.width = 600;
    canvas.height = 80;

    if(params.bars) {
        canvas.height += (params.bars.length * 6);
    }

    let context = canvas.getContext("2d");
    context.font = "bold 50px sans-serif";

    let metrics = context.measureText(text);
    let textWidth = metrics.width;
    let textHeight = 50;

    context.lineJoin = "miter"; 
    context.lineWidth = 8;
    context.miterLimit = 2;
    context.fillStyle = params.color;
    context.strokeStyle = "#000000";

    context.strokeText(text, (canvas.width - textWidth) / 2, 40);
    context.fillText(text, (canvas.width - textWidth) / 2, 40);

    if(params.bars) {

        let barX = (canvas.width - textWidth) / 2;
        let barY = 38 + Math.ceil(textHeight / 2);

        for(let i = 0; i < params.bars.length; i++) {

            const bar = params.bars[i];
            const width = bar.percent * textWidth;

            context.fillStyle = "#000000";
            context.fillRect(barX,barY,textWidth,4);

            context.fillStyle = bar.color;
            context.fillRect(barX,barY,width,4);

            barY += 6;
        }
    }

    const texture = new Texture(canvas);
    texture.needsUpdate = true;
    texture.colorSpace = USE_COLORSPACE;

    texture.magFilter = NearestFilter;
    texture.minFilter = NearestFilter;

    const matOptions = {
        map: texture,
        depthWrite: false,
        depthTest: false,
        transparent: true
    };

    const spriteMaterial = new SpriteMaterial(matOptions);
    const sprite = new Sprite(spriteMaterial);
    sprite.scale.set(8, 1, 1);
    sprite.renderOrder = 999;
    return sprite;
}

function getRadialTexture(cCenter,cEdge,intensity) {

    if(!intensity) {
        intensity = 1;
    }

    let txidx = cCenter + "." + cEdge + "." + intensity;

    if(commonRadialTextures[txidx]) {
        return commonRadialTextures[txidx];
    }

    let canvas = document.createElement("canvas");
    let context = canvas.getContext("2d");

    canvas.height = 64;
    canvas.width = 64;

    let grd = context.createRadialGradient(32,32,8,32,32,32);
    grd.addColorStop(0,cCenter);
    grd.addColorStop(1,cEdge);

    context.fillStyle = grd;

    for(let i = 0; i < intensity; i++) {
        context.fillRect(0,0,64,64);
    }

    let texture = new Texture(canvas);
    texture.needsUpdate = true;
    texture.colorSpace = USE_COLORSPACE;

    commonRadialTextures[txidx] = texture;

    return texture;
}

function getFinalMat(matOptions, emissive, metal, useBasic) {
    let mat = null;

    if(emissive) {
        matOptions.emissive = emissive; 
    }

    // Toy mode functionality removed - was causing rendering issues
    if(metal) {
        matOptions.roughness = 0.8;
        matOptions.metalness = 0.8;
        mat = new MeshStandardMaterial(matOptions);
    } else {
        if(useBasic) {
            mat = new MeshBasicMaterial(matOptions);
        } else {
            mat = new MeshLambertMaterial(matOptions);
        }
    }

    return mat;
}

function completeSpriteMaterialLoad(callback,matName,tx,opacity) {
    const matOptions = {
        map: tx,
        depthWrite: true,
        transparent: true
    };

    if(opacity != 1) {
        matOptions.opacity = opacity;
    }

    let material = new SpriteMaterial(matOptions);

    commonMaterials[matName] = material;

    callback(material);
}

function drawTextureGridline(buildContext) {

    buildContext.strokeStyle = "rgba(0, 0, 0 , 0.25)";

    buildContext.lineWidth = Math.ceil(useTextureSize / 16);

    buildContext.beginPath();
    buildContext.moveTo(0,0);
    buildContext.lineTo(0, useTextureSize);
    buildContext.lineTo(useTextureSize, useTextureSize);
    buildContext.stroke();
}

function getChunkTileNeighbor(data, x, y, z, dep) {

    if(y < 0) {
        return null;
    }

    if(x < 0 || z > data.length - 1) {
        return null;
    }

    if(z < 0 || z > data[0].length - 1) {
        return null;
    }

    if(!data[x]) {
        return null;
    }

    let tile = data[x][z];

    if(!tile) {
        return null;
    }

    let useZ = 0;

    if(tile.z) {
        useZ = tile.z;
    }

    if(useZ < y) {
        return null;
    }

    if(tile.isDepressed != dep) {
        return -1;
    }

    

    return tile;
}

function setVRCameraTheta(instance) {
    instance.activeCamera.getWorldDirection(instance.cameraVector);

    const currentPlayerDirRadians = Math.atan2(instance.cameraVector.x,instance.cameraVector.z) + π;
    const thetaRot = currentPlayerDirRadians * ONE_EIGHTY_π_REV;

    instance.theta = thetaRot * 2;

    if(instance.theta > 720) {
        instance.theta = instance.theta - 720;
    }

    if(instance.theta < 0) {
        instance.theta = 720 + instance.theta;
    }
}

function normalizeAperture(ap) {
    return ap * 0.001;
}

function normalizeChunkMaterialValue(value, defaultValue) {
    if(value == null || value == undefined || isNaN(value)) {
        return defaultValue;
    }

    const numeric = Number(value);

    if(numeric < 0) {
        return 0;
    }

    if(numeric > 1) {
        return 1;
    }

    return numeric;
}

function initController(instance, index) {
    const controller = instance.renderer.xr.getController(index);
    const grip = instance.renderer.xr.getControllerGrip(index);

    let gripMesh = null;

    controller.addEventListener("connected", function ( event ) {
        controller.add(buildController(event.data));

        if(index == 0) {
            instance.vrController0 = controller;
        }

        if(index == 1) {
            instance.vrController1 = controller;
        }

        if(!instance.useVRControllerGrips) {
            if(event.data.targetRayMode && event.data.targetRayMode == "tracked-pointer") {
                if(!sphereHandGeo) {
                    sphereHandGeo = new SphereGeometry(1,16,8);
                }

                const material = new MeshStandardMaterial( { color: "#444444" } );
                gripMesh = new Mesh(sphereHandGeo, material );
                gripMesh.scale.set(0.04,0.04,0.04);

                grip.add(gripMesh);

                instance.vrCamHolder.add(grip);
            }
        }
        
    } );

    controller.addEventListener("disconnected", function () {
        controller.remove(controller.children[0]);

        if(index == 0) {
            instance.vrController0 = null;
        }

        if(index == 1) {
            instance.vrController1 = null;
        }
    } );

    if(!controllerModelFactory) {
        controllerModelFactory = new XRControllerModelFactory();
    }

    grip.add(controllerModelFactory.createControllerModel(grip));
    instance.vrCamHolder.add(grip);

    instance.vrCamHolder.add(controller);


    return controller;
}

function handleInstanceRender(instance, t) {

    if(!instance) {
        return;
    }


    if(instance.lastRAF == null) {
        instance.lastRAF = t;
    }

    const elapsed = t - instance.lastRAF;
    instance.lastRAF = t;

    instance.curDelta = elapsed / TARGET_DELTA;

    instance.lastFPS.push(1000 / elapsed);

    calculateCurrentFPS(instance);

    if(isNaN(instance.curDelta)) {
        instance.curDelta = 1;
    }

    runChunkBuildJobs(instance);

    handleInstanceGamepadScrolling(instance);

    if(instance.touchPadMode) {
        if(!instance.virtPad) {
            instance.virtPad = GPH.createVirtualPad({
                canvas: instance.touchOverlay,
                leftStick: instance.virtPadLeft,
                rightStick: instance.virtPadRight,
                buttons: instance.touchPadButtons
            });
        }

        instance.virtPad.render();

        if(instance.canvas.style.pointerEvents != "none") {
            instance.canvas.style.pointerEvents = "none";
        }

        if(instance.touchOverlay.style.display != "block") {
            instance.touchOverlay.style.display = "block";
        }
    } else {
        if(instance.canvas.style.pointerEvents != "all") {
            instance.canvas.style.pointerEvents = "all";
        }

        if(instance.touchOverlay.style.display != "none") {
            instance.touchOverlay.style.display = "none";
        }
    }

    for(let ps in instance.particleSystems) {
        const system = instance.particleSystems[ps];

        processSpecialParticleSystem(system,elapsed,instance);
        stepParticleSystem(system,elapsed);
    }

        // Tick every liquid material's scene-dependent uniforms. Once per material per
    // frame, not once per chunk: the materials are shared between chunks, so this is a
    // handful of writes however much water is on screen. Sun and sky are read from the
    // engine's own lights and sky colours so that the glint on the water and the
    // shadows on the land come from one source rather than from two numbers kept in step.
    if(instance.liquidMaterials && instance.liquidMaterials.size > 0) {
        const liquidTime = performance.now() * 0.001;

        const ambientBase = (!instance.skydome && instance.stardome) ? 0.5 : 0.75;
        let ambient = Number.isFinite(instance.hemiBrightness) ? instance.hemiBrightness * ambientBase : 0.5;

        if(instance.sunAngle < 0 || instance.sunAngle > 180) {
            ambient = Number.isFinite(instance.hemiBrightness) ? instance.hemiBrightness * 0.5 : 0.25;
        }

        const lighting = {
            time: liquidTime,
            sunAngle: instance.sunAngle,
            sunColor: instance.sunColor,
            sunIntensity: sunIntensityFor(instance.sunAngle, 1),
            skyColor: instance.skyBottomColor,
            ambient: ambient,
            cameraPosition: instance.activeCamera ? instance.activeCamera.position : null
        };

        instance.liquidMaterials.forEach(function(liquidMaterial) {
            updateLiquidUniforms(liquidMaterial, lighting);
        });
    }

    // Update enhanced water animation
    if(instance.waterPlane && instance.waterPlane.isSimpleWater) {
        const timeSeconds = performance.now() * 0.001;
        const uniforms = instance.waterPlane.material.uniforms;
        
        uniforms.time.value = timeSeconds;
        
        // Update camera position for enhanced effects (fresnel, etc.)
        if(uniforms.cameraPosCustom && instance.activeCamera) {
            uniforms.cameraPosCustom.value.copy(instance.activeCamera.position);
        }
        
        // Update world offset so waves appear fixed in world space
        if(uniforms.worldOffset) {
            uniforms.worldOffset.value.copy(instance.waterPlane.position);
        }
    }

    beginObjectUpdatePass(instance);

    for(const ob of instance.activeUpdateObjects) {
        updateObjectLoop(instance, ob, instance.curDelta);
    }

    // retry removals
    const doRetries = [];

    while(instance.removeRetryObjects.length > 0) {
        doRetries.push(instance.removeRetryObjects.pop());
    }

    while(doRetries.length > 0) {

        let ro = doRetries.pop();

        if(ro.tries < 20) {
            instance.removeObject(ro.id,ro.tries);
        } else {
            delete instance.objects[ro.id];
        }
        
    }

    doPostProcessing(instance);
    
    // Adaptive rendering based on performance
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    // Skip rendering if FPS is low and nothing critical has changed
    if (isMobile && instance.curFPS < 30 && !instance.shouldRender) {
        return;
    }
    
    // Reset shouldRender flag after processing
    instance.shouldRender = false;
    
    if(instance.edgeScrolling && instance.edgeScrollDir) {

        if(instance.edgeScrollDir == "top") {
            conductPan(instance, 0, -EDGE_SCROLLING_SPEED);
        }

        if(instance.edgeScrollDir == "left") {
            conductPan(instance, -EDGE_SCROLLING_SPEED, 0);
        }

        if(instance.edgeScrollDir == "bottom") {
            conductPan(instance, 0, EDGE_SCROLLING_SPEED);
        }

        if(instance.edgeScrollDir == "right") {
            conductPan(instance, EDGE_SCROLLING_SPEED, 0);
        }
    }
    
    if(instance.renderLoopFunction) {
        instance.renderLoopFunction(elapsed, instance.curDelta, instance.curFPS);
    }

    if(instance.orientationRenderer) {
        instance.orientationRenderer.render(instance.orientationScene, instance.orientationCamera);

        if(instance.orientationCube) {

            const th = -MathUtils.degToRad(instance.theta / 2);
            const ph = MathUtils.degToRad(instance.phi / 2);

            instance.orientationCube.rotation.set(ph,th,0);
        }
    }

    if(instance.vrSession) {

        if(instance.vrController0 || instance.vrController1) {
            let useController = instance.vrController1;

            if(!useController) {
                useController = instance.vrController0;
            }

            if(useController) {
                tempMatrix.identity().extractRotation(useController.matrixWorld);

                instance.raycaster.ray.origin.setFromMatrixPosition(useController.matrixWorld );
                instance.raycaster.ray.direction.set( 0, 0, - 1 ).applyMatrix4( tempMatrix );
    
                const hits = instance.raycaster.intersectObjects(instance.hitTestObjects, true);
                const hitPosition = checkHits(hits);
    
                if(hitPosition) {
                    instance.lastHoverReport.x = hitPosition.x;
                    instance.lastHoverReport.y = hitPosition.y;
                    instance.lastHoverReport.z = hitPosition.z;
        
                    if(hitPosition.z < 0) {
                        hitPosition.z = 0;
                    }
    
                    if(instance.hoverFunction) {
                        instance.hoverFunction(
                            buildInteractionResult(instance,{
                                down: false
                            }, hitPosition, 0, 0, "vr")
                        );
                    }
                }
            }
        } 
    } else {
        let tgtOb = null;

        if(instance.cameraTarget) {
            if(instance.objects[instance.cameraTarget]) {
                tgtOb = instance.objects[instance.cameraTarget];
            }
        }

        if(tgtOb) {

            const camScale = instance.cameraScale;

            instance.vrCamHolder.scale.set(camScale, camScale, camScale);
            instance.followCameraZOffset = DEF_CAMZ_OFFSET;
            instance.followCameraDistance = 5;

            resetObjectCameraPosition(instance, tgtOb);

            instance.radius = 20;

            instance.vrCamHolder.position.lerp(tgtOb.cameraPosition, instance.lerpSpeed);

            instance.centerPosition.x = tgtOb.x;
            instance.centerPosition.y = tgtOb.y;

            instance.activeCamera.lookAt(tgtOb.cameraTarget);
        }
    }

    if(instance.vppInstances) {
        processVPPInstancesOld(instance);
    }
}

function onDown(e) {

    windowFocused = true;

    const instance = scrollInstances[e.element.instanceId];

    let x = e.x;
    let y = e.y;
    
    if(instance.effectiveScale != 1) {
        x *= instance.effectiveScale;
        y *= instance.effectiveScale;
    }

    if(instance.pointerListener) {
        instance.pointerListener({
            event: "down",
            object: e.element,
            id: e.id,
            x: x,
            y: y,
            type: e.type,
            pressure: e.pressure,
            which: e.which
        });
    }

    const pointer = getPointer(instance, e.id, x, y, e.type, e.which);

    pointer.down = true;
    pointer.x = x;
    pointer.y = y;
    pointer.lx = x;
    pointer.ly = y;

    instance.pointersDown++;

    if(e.type == "mouse" && e.which && e.which == 3) {
        pointer.right = true;
    } else {
        pointer.right = false;
    }

    if(e.which) {
        pointer.button = e.which;
    }
}

function onMove(e) {
    windowFocused = true;
    
    const instance = scrollInstances[e.element.instanceId];

    if(!instance) {
        return;
    }

    let x = e.x;
    let y = e.y;
    
    if(instance.effectiveScale != 1) {
        x *= instance.effectiveScale;
        y *= instance.effectiveScale;
    }

    if(instance.pointerListener) {
        instance.pointerListener({
            event: "move",
            object: e.element,
            id: e.id,
            x: x,
            y: y,
            type: e.type
        });
    }

    instance.edgeScrollDir = null;

    const pointer = getPointer(instance, e.id, x, y, e.type);

    if(instance.pointersDown == 2) {
        pointer.lx = x;
        pointer.ly = y;
        handlePinch(instance);
        return;
    }

    if(pointer.down) {

        if(instance.cameraMode == CAMERA_MODES.ROTATE) {
            const difX = (x - pointer.x) / instance.effectiveScale;
            const difY = (y - pointer.y) / instance.effectiveScale;

            instance.theta = - (difX * 0.5) + pointer.theta;
            instance.phi = (difY * 0.5) + pointer.phi;

            if(instance.theta > 720) {
                instance.theta = instance.theta - 720;
            }

            if(instance.theta < 0) {
                instance.theta = 720 + instance.theta;
            }

            instance.phi = Math.min(180, Math.max(-180, instance.phi));

            if(instance.phi > instance.maxPhi) {
                instance.phi = instance.maxPhi;
            }

            if(instance.phi < instance.minPhi) {
                instance.phi = instance.minPhi;
            }

            setCameraPosition(instance);
        }

        
        if(instance.cameraMode == CAMERA_MODES.PAN) {
            const difX = (pointer.lx - x) / instance.effectiveScale;
            const difY = (pointer.ly - y) / instance.effectiveScale;

            conductPan(instance, difX, difY);
        }

    }

    pointer.lx = x;
    pointer.ly = y;

    checkHoverHit(instance, x, y, pointer, e.type);

    if(instance.edgeScrolling && e.type && e.type == "mouse") {
        if(y < EDGE_SCROLLING_BUFFER) {
            instance.edgeScrollDir = "top";
        }

        if(x < EDGE_SCROLLING_BUFFER) {
            instance.edgeScrollDir = "left";

            if(y < EDGE_SCROLLING_BUFFER) {
                instance.edgeScrollDir = "topleft";
            }

            if(y > instance.lastHeight - EDGE_SCROLLING_BUFFER) {
                instance.edgeScrollDir = "bottomleft";
            }
        }

        if(y > instance.lastHeight - EDGE_SCROLLING_BUFFER) {
            instance.edgeScrollDir = "bottom";
        }

        if(x > instance.lastWidth - EDGE_SCROLLING_BUFFER) {
            instance.edgeScrollDir = "right";

            if(y < EDGE_SCROLLING_BUFFER) {
                instance.edgeScrollDir = "topright";
            }

            if(y > instance.lastHeight - EDGE_SCROLLING_BUFFER) {
                instance.edgeScrollDir = "bottomright";
            }
        }
    }
}

function onUp(e) {

    const instance = scrollInstances[e.element.instanceId];

    if(!instance) {
        return;
    }

    const pointer = getPointer(instance, e.id, null, null, e.type);

    if(instance.pointerListener) {
        instance.pointerListener({
            event: "up",
            object: e.element,
            id: e.id,
            type: e.type,
            which: pointer.button
        });
    }

    if(pointer.down) {
        pointer.down = false;
        instance.pointersDown--;

        let a = pointer.x - pointer.lx;
        let b = pointer.y - pointer.ly;

        let dist = Math.sqrt(a * a + b * b);

        if(dist > MAX_MOUSE_MOVE) {
            clearPointers(instance);
            return;
        }

        const hitPosition = actualLocationToVirtual(instance,pointer.x,pointer.y);

        if(hitPosition) {
            if(instance.clickFunction) {

                if(hitPosition.z < 0) {
                    hitPosition.z = 0;
                }

                if(pointer.right && instance.rightClickFunction) {
                    instance.rightClickFunction(
                        buildInteractionResult(instance, pointer, hitPosition, pointer.x, pointer.y, e.type)
                    );
                } else {
                    instance.clickFunction(
                        buildInteractionResult(instance, pointer, hitPosition, pointer.x, pointer.y, e.type)
                    );
                }

                    
            }
        }
    }

    clearPointers(instance);
}

function onMouseWheel(e) {
    const instance = scrollInstances[this.instanceId];
    const normalized = normalizeWheel(e, instance.mouseScroll);

    if(instance.wheelFunction) {
        const handled = instance.wheelFunction(normalized);

        if(handled) {
            return;
        }
    }

    if(instance.fineScrolling) {
        if(normalized.spinY > 0) {
            doZoom(instance, 0.1);
        } else {
            doZoom(instance, -0.1);
        }
    } else {
        doZoom(instance, normalized.spinY);
    }

    
    setCameraPosition(instance);
}

function normalizeWheel(event) {
    let sX = 0, sY = 0, pX = 0, pY = 0;

    if ("detail"      in event) { sY = event.detail; }
    if ("wheelDelta"  in event) { sY = -event.wheelDelta / 120; }
    if ("wheelDeltaY" in event) { sY = -event.wheelDeltaY / 120; }
    if ("wheelDeltaX" in event) { sX = -event.wheelDeltaX / 120; }

    if ( "axis" in event && event.axis === event.HORIZONTAL_AXIS ) {
        sX = sY;
        sY = 0;
    }

    pX = sX * PIXEL_STEP;
    pY = sY * PIXEL_STEP;

    if ("deltaY" in event) { pY = event.deltaY; }
    if ("deltaX" in event) { pX = event.deltaX; }

    if ((pX || pY) && event.deltaMode) {
        if (event.deltaMode == 1) { 
            pX *= LINE_HEIGHT;
            pY *= LINE_HEIGHT;
        } else {  
            pX *= PAGE_HEIGHT;
            pY *= PAGE_HEIGHT;
        }
    }

    if (pX && !sX) { sX = (pX < 1) ? -1 : 1; }
    if (pY && !sY) { sY = (pY < 1) ? -1 : 1; }

    return { 
        pinX  : sX,
        spinY  : sY,
        pixelX : pX,
        pixelY : pY 
    };
}

function buildController( data ) {
    let geometry, material;

    switch ( data.targetRayMode ) {

    case "tracked-pointer":
        geometry = new BufferGeometry();
        geometry.setAttribute("position", new Float32BufferAttribute([ 0, 0, 0, 0, 0, - 1 ], 3));
        geometry.setAttribute("color", new Float32BufferAttribute([ 0.5, 0.5, 0.5, 0, 0, 0 ], 3));

        material = new LineBasicMaterial({ vertexColors: true, blending: AdditiveBlending });

        return new Line( geometry, material );

    case "gaze":
        geometry = new RingGeometry( 0.02, 0.04, 32 ).translate( 0, 0, - 1 );
        material = new MeshBasicMaterial( { opacity: 0.5, transparent: true } );

        return new Mesh( geometry, material );
    }

}

function stepParticleSystem(system,timeElapsed) {
    const timeElapsedS = timeElapsed * 0.001;

    updateParticleSystemParticles(system,timeElapsedS);
    updateParticleSystemGeometry(system);
}

/**
 * Post-process the scene
 * @param {Scroll3dEngine} instance - The instance object
 */
function doPostProcessing(instance) {

    if(!instance.renderer) {
        return;
    }

    instance.renderer.clear();
    instance.activeCamera.layers.set(0);

    // In non-VR the HUD is rendered in a dedicated second pass on layer 1 so
    // it stays crisp above post-processing. In XR the extra pass can't target
    // the headset framebuffer, so the HUD must be on the shared layer (0) and
    // be drawn as part of the main XR render in both eyes.
    if(instance.currentHudCanvasMesh) {
        instance.currentHudCanvasMesh.layers.set(instance.vrSession ? 0 : 1);
    }

    let rendered = false;

    if(!instance.vrSession) {
        if(instance.effectAnaglyph) {
            instance.effectAnaglyph.render(instance.scene, instance.activeCamera);
            rendered = true;
        }
    
        if(!rendered && instance.postprocessor && instance.postprocessor.composer) {
            instance.postprocessor.composer.render();
            rendered = true;
        }
    }
        
    if(!rendered) {
        instance.renderer.render(instance.scene, instance.activeCamera);
    }
    
    renderHUDCanvas(instance);

    if(instance.waterPlane) {

        if(!globalClock) {
            globalClock = new Clock();
        }

        instance.waterPlane.material.uniforms.time.value += globalClock.getDelta();
    }
}

function renderHUDCanvas(instance) {
    if(instance.currentHudCanvas) {
        if(!instance.vrSession) {
            instance.renderer.clearDepth();
            instance.activeCamera.layers.set(1);
            instance.renderer.render(instance.scene, instance.activeCamera);
            instance.activeCamera.layers.set(0);
        }
    }
}

function conductPan(instance, x, y) {
        
    const thetaRot = instance.theta / 2;

    let rotation = thetaRot * ONE_EIGHTY_π;

    if(rotation == 0) {
        rotation = 360 * ONE_EIGHTY_π;
    }
    
    const useRotation = rotation;

    const cos = Math.cos(useRotation);
    const sin = Math.sin(useRotation);

    const cX = (cos * x) + (sin * y);
    const cY = (cos * y) - (sin * x);

    instance.centerPosition.x += cX / 16;
    instance.centerPosition.y += cY / 16;

    setCameraPosition(instance);
}

function processSpecialParticleSystem(system,timeElapsed,instance) {

    if(!system.isSpecial) {
        return;
    }

    // handle snow system generation
    if(system.isSpecial == "snow") {

        if(!instance.isSnowing) {
            return;
        }

        let size = 0.20;

        let cSpline = new LinearSpline((t, a, b) => {
            const c = a.clone();
            return c.lerp(b, t);
        });
    
        cSpline.AddPoint(0.0, new Color("#ffffff"));

        let aSpline = new LinearSpline((t, a, b) => {
            return a + t * (b - a);
        });

        aSpline.AddPoint(1.0, 0.7);

        let addCount = randomIntFromInterval(0,20);
        let snowCenterPos = instance.vrCamHolder.position;

        addFlakes(system,size,cSpline,aSpline,snowCenterPos,addCount);

        addCount = randomIntFromInterval(0,20);
        snowCenterPos = instance.centerPosition;

        addFlakes(system,size,cSpline,aSpline,snowCenterPos,addCount);
    }
}

function handleInstanceGamepadScrolling(instance) {
    let zoomax = null;
    let rotax = null;

    let panAxX = 0;
    let panAxY = 0;

    if(instance.cameraMode == CAMERA_MODES.LOCKED) {
        instance.axisStates.leftX = 0;
        instance.axisStates.leftY = 0;
        instance.axisStates.rightX = 0;
        instance.axisStates.rightY = 0;
    }

    if(instance.rotationLock) {
        instance.axisStates.rightX = 0;
    }

    for(let axis in instance.axisStates) {

        let val = instance.axisStates[axis];

        if(val < AXIS_DEADZONE && val > -AXIS_DEADZONE) {
            val = 0;
        }

        if(axis == "leftX") {
            panAxX = val;
        }

        if(axis == "leftY") {
            panAxY = val;
        }

        if(axis == "rightX") {
            rotax = val;
        }

        if(axis == "rightY") {
            zoomax = val;
        }
    }

    if(!instance.vrSession && rotax) {
        instance.theta -= rotax * 4;

        if(instance.theta > 720) {
            instance.theta = instance.theta - 720;
        }

        if(instance.theta < 0) {
            instance.theta = 720 + instance.theta;
        }

        setCameraPosition(instance);
    }

    if(panAxX || panAxY) {
        conductPan(instance, panAxX * 5, panAxY * 5);

        let padClassic = true;

        if(instance.lastPadId && instance.lastPadId.indexOf("vr") == 0) {
            padClassic = false;
        }

        if(padClassic) {
            const x = instance.lastWidth / 2;
            const y = instance.lastHeight / 2;

            checkHoverHit(instance, x, y, {
                down: false
            }, "gamepad");
        }
    }

    if(zoomax) {
        doZoom(instance, zoomax);
    }
}

/**
 * OLD VPP processing system as fallback
 */
function processVPPInstancesOld(instance) {

    const startTime = performance.now();
    let processedCount = 0;
    
    for(let insName in instance.vppInstances) {
        const instOb = instance.vppInstances[insName];

        if(!instOb || instOb.loading || !instOb.changed || !instOb.rawMesh) {
            continue;
        }

        // Check if we've hit our processing budget
        const elapsed = performance.now() - startTime;
        if (elapsed > instance.vppProcessingBudget && processedCount >= instance.maxVPPInstancesPerFrame) {
            break; // Defer remaining processing to next frame
        }

        setupVPPInstanceObject(instance, instOb);
        processedCount++;
    }
}

function setupVPPInstanceObject(instance, instOb) {
    if(!instance || !instOb) {
        return;
    }

    if(instOb.needsSetup) {

        instOb.needsSetup = false;

        instOb.box = new Box3().setFromObject(instOb.rawMesh);
        instOb.size = new Vector3();

        instOb.box.getSize(instOb.size);

        const geometry = instOb.rawMesh.geometry;
        const material = instOb.rawMesh.material;

        geometry.center();

        instOb.mesh = new InstancedMesh(geometry, material, DEF_INSTANCE_COUNT);

        //addObjToHittest(instance, instOb, 0);

        instOb.mesh.castShadow = true;
        instOb.mesh.receiveShadow = true;

        instance.scene.add(instOb.mesh);
    }

    if(!instOb.mesh) {
        instOb.needsSetup = true;
        return;
    }

    const newObs = [];
    const newItems = [];

    let hittable = false;

    for(let i = 0; i < instOb.items.length; i++) {
        const item = instOb.items[i];

        const ob = instance.objects[item];

        if(!item || !ob || ob.isDisposed) {
            continue;
        }

        if(!ob.notHittable) {
            hittable = true;
        }

        newItems.push(item);
        newObs.push(ob);
    }

    removeObjFromHittest(instance, instOb);

    if(hittable) {
        addObjToHittest(instance, instOb, 0);
    }

    instOb.items = newItems;

    instOb.mesh.count = newItems.length;

    const width = instOb.size.x / 2;
    const height = instOb.size.z / 2;
    const tall = instOb.size.y / 2;

    // Optimize matrix updates by batching them
    const matricesToUpdate = [];
    
    for(let i = 0; i < newObs.length; i++) {
        const obj = newObs[i];

        if(!obj) {
            continue;
        }

        let x = (obj.x * 2) + width;
        let y = (obj.y * 2) + height;

        
        if(obj.scale == 1 && obj.centerInTile) {
            x = Math.ceil(x);
            y = Math.ceil(y);
        }

        const z = (obj.z * 2) + tall;

        obj.object.position.set(x, z, y);

        if(obj.rot != undefined) {
            obj.object.rotation.set(0, MathUtils.degToRad(obj.rot), 0);
        }

        obj.object.updateMatrix();

        // Store matrix updates for batch processing
        matricesToUpdate.push({ index: i, matrix: obj.object.matrix });
    }

    // Batch matrix updates to reduce GPU state changes
    for(let j = 0; j < matricesToUpdate.length; j++) {
        const update = matricesToUpdate[j];
        instOb.mesh.setMatrixAt(update.index, update.matrix);
    }

    instOb.mesh.needsUpdate = true;

    if(instOb.mesh.instanceMatrix) {
        instOb.mesh.instanceMatrix.needsUpdate = true;
    }

    // Optimize bounding sphere computation - only do it when necessary
    //const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (instOb.mesh.computeBoundingSphere) {
        instOb.mesh.computeBoundingSphere();
    }

    if(instOb.mesh.updateMatrix) {
        instOb.mesh.updateMatrix();
    }

    instOb.changed = false;
}

function getPointer(instance, id, x, y, type, button) {

    if(!instance) {
        return null;
    }

    if(instance.allPointers[id]) {
        return instance.allPointers[id];
    }

    if(!button) {
        button = -1;
    }

    instance.allPointers[id] = {
        x: x,
        y: y,
        theta: instance.theta,
        phi: instance.phi,
        lx: x,
        ly: y,
        primary: false,
        type: type,
        right: false,
        id: id,
        down: false,
        button: button
    };

    if(instance.pointersDown == 0) {
        instance.allPointers[id].primary = true;
        instance.primaryPointer = instance.allPointers[id];
    }

    return instance.allPointers[id];
}

function handlePinch(instance) {
    let pointer1,pointer2;

    for(let prop in instance.allPointers) {
        if(instance.allPointers[prop].down) {
            if(!pointer1) {
                pointer1 = instance.allPointers[prop];
            } else {
                if(!pointer2) {
                    pointer2 = instance.allPointers[prop];
                }
            }
        }
    }

    if(!pointer1 || !pointer2) {
        return;
    }

    const c = distBetweenPoints(pointer1.lx, pointer1.ly, pointer2.lx, pointer2.ly) / instance.effectiveScale;

    if(instance.lastPinchDistance == 0) {
        instance.lastPinchDistance = c;
        return;
    }

    if(c > instance.lastPinchDistance + 3) {
        doZoom(instance, -1);
    }

    if(c < instance.lastPinchDistance - 3) {
        doZoom(instance, 1);
    }

    instance.lastPinchDistance = c;
}

function checkHoverHit(instance, x, y, pointer, type) {


    const hitPosition = actualLocationToVirtual(instance, x, y);

    if(hitPosition) {
        instance.lastHoverReport.x = hitPosition.x;
        instance.lastHoverReport.y = hitPosition.y;
        instance.lastHoverReport.z = hitPosition.z;

        if(hitPosition.z < 0) {
            hitPosition.z = 0;
        }

        if(instance.hoverFunction) {
            instance.hoverFunction(
                buildInteractionResult(instance,pointer,hitPosition,x,y,type)
            );
        }
    }
}

function clearPointers(instance) {
    if(instance.pointersDown <= 0) {
        instance.pointersDown = 0;
        instance.allPointers = {};
        instance.primaryPointer = null;
        instance.lastPinchDistance = 0;
    }
}

function doZoom(instance, amount) {

    if(instance.zoomLocked) {
        return;
    }

    let radius = instance.radius;

    amount *= 4;

    radius += amount;

    if(radius < instance.minZoom) {
        radius = instance.minZoom;
    }

    if(radius > instance.maxZoom) {
        radius = instance.maxZoom;
    }

    instance.centerOnPosition({
        radius: radius
    });

    if(instance.onZoomed) {
        instance.onZoomed(radius);
    }
}

function updateParticleSystemParticles(system,timeElapsed) {
    for(let p of system.particles) {
        p.life -= timeElapsed;
    }

    const newParts = [];

    for(let i = 0; i < system.particles.length; i++) {
        const p = system.particles[i];

        if(p.life > 0) {
            newParts.push(p);
        } else {
            if(globalParticleRecycling.length < 2000) {
                globalParticleRecycling.push(p);
            }
        }
    }

    system.particles = newParts;

    for(let p of system.particles) {
        const t = 1.0 - p.life / p.maxLife;

        p.rotation += timeElapsed * 0.5;
        p.alpha = p.alpheSpline.Get(t);
        p.currentSize = p.size * system.sizeSpline.Get(t);
        p.colour.copy(p.colorSpline.Get(t));

        p.position.add(p.velocity.clone().multiplyScalar(timeElapsed));

        const drag = p.velocity.clone();

        drag.multiplyScalar(timeElapsed * 0.1);

        drag.x = Math.sign(p.velocity.x) * Math.min(Math.abs(drag.x), Math.abs(p.velocity.x));
        drag.y = Math.sign(p.velocity.y) * Math.min(Math.abs(drag.y), Math.abs(p.velocity.y));
        drag.z = Math.sign(p.velocity.z) * Math.min(Math.abs(drag.z), Math.abs(p.velocity.z));

        p.velocity.sub(drag);
    }

    system.particles.sort((a,b) => {
        // Skip expensive sorting on mobile for performance
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        if (isMobile && system.particles.length > 50) {
            return 0; // Skip sorting for large particle counts on mobile
        }
        
        const d1 = system.params.camera.position.distanceTo(a.position);
        const d2 = system.params.camera.position.distanceTo(b.position);

        if (d1 > d2) {
            return 1;
        }
    
        if (d1 < d2) {
            return -1;
        }
    
        return 0;
    });
}

function updateParticleSystemGeometry(system) {
    if(!system) {
        return;
    }

    const positions = [];
    const sizes = [];
    const colours = [];
    const angles = [];

    for(let p of system.particles) {
        positions.push(p.position.x,p.position.y,p.position.z);
        colours.push(p.colour.r, p.colour.g, p.colour.b, p.alpha);
        sizes.push(p.currentSize);
        angles.push(p.rotation);
    }

    system.geometry.setAttribute(
        "position",
        new Float32BufferAttribute(positions,3)
    );

    system.geometry.setAttribute(
        "size", new Float32BufferAttribute(sizes, 1));

    system.geometry.setAttribute(
        "colour", new Float32BufferAttribute(colours, 4));

    system.geometry.setAttribute(
        "angle", new Float32BufferAttribute(angles, 1));


    system.geometry.attributes.position.needsUpdate = true;
    system.geometry.attributes.size.needsUpdate = true;
    system.geometry.attributes.colour.needsUpdate = true;
    system.geometry.attributes.angle.needsUpdate = true;
}

function addFlakes(system, size, cSpline, aSpline, snowCenterPos, addCount) {
    for(let i = 0; i < addCount; i++) {
        let ux = randomIntFromInterval((snowCenterPos.x * 2) - SNOW_RANGE,(snowCenterPos.x * 2) + SNOW_RANGE);
        let uy = randomIntFromInterval(0,(snowCenterPos.z * 2) + SNOW_RANGE);
        let uz = randomIntFromInterval((snowCenterPos.y * 2) - SNOW_RANGE,(snowCenterPos.y * 2) + SNOW_RANGE);

        const life = 50;

        system.particles.push(getNewParticle({
            position: new Vector3(ux,uy,uz),
            size: (Math.random() * 0.5 + 0.5) * size,
            colour: new Color("#ffffff"),
            colorSpline: cSpline,
            alpha: 0.99,
            alpheSpline: aSpline,
            life: life,
            maxLife: life,
            rotation: Math.random() * 2.0 * π,
            velocity: new Vector3(0, -3.5, 0)
        }));
    }
}

function calculateCurrentFPS(instance) {
    let fps = 0;

    for(let i = 0; i < instance.lastFPS.length; i++) {
        fps += instance.lastFPS[i];
    }

    fps /= instance.lastFPS.length;

    instance.curFPS = fps;

    if(isNaN(instance.curFPS)) {
        instance.curFPS = TARGET_FPS;
    }

    if(instance.lastFPS.length > 100) {
        instance.lastFPS.shift();
    }
}

/**
 * Apply per-chunk shadow bias by modifying mesh position during shadow pass
 * This creates chunk-specific bias without affecting character shadows
 */
function applyChunkShadowBias(mesh, instance) {
    if (!instance.usePerMaterialShadowBias) {
        return; // Skip if per-material bias disabled
    }
    
    // Store reference to original onBeforeRender if it exists
    const originalOnBeforeRender = mesh.onBeforeRender;
    
    mesh.onBeforeRender = function(renderer, scene, camera, geometry, material, group) {
        // Call original onBeforeRender if it exists
        if (originalOnBeforeRender) {
            originalOnBeforeRender.call(this, renderer, scene, camera, geometry, material, group);
        }
        
        // Check if this is a shadow pass (camera is the shadow camera)
        if (camera.isDirectionalLightShadow || camera.isSpotLightShadow || camera.isPointLightShadow) {
            // Apply terrain-specific bias by slightly offsetting the mesh during shadow rendering
            this.position.y -= 0.001; // Small offset to reduce self-shadowing at chunk edges
        }
    };
    
    // Store reference to original onAfterRender if it exists
    const originalOnAfterRender = mesh.onAfterRender;
    
    mesh.onAfterRender = function(renderer, scene, camera, geometry, material, group) {
        // Check if this was a shadow pass
        if (camera.isDirectionalLightShadow || camera.isSpotLightShadow || camera.isPointLightShadow) {
            // Restore original position after shadow rendering
            this.position.y += 0.001;
        }
        
        // Call original onAfterRender if it exists
        if (originalOnAfterRender) {
            originalOnAfterRender.call(this, renderer, scene, camera, geometry, material, group);
        }
    };
}

function addCanvasChunk(instance, data) {
    return new Promise((resolve, reject) => {
        doWorkCanvasChunk(instance, data, function() {
            resolve();
        });
    });
}

// Canvas chunks are built from a per-instance queue drained inside the frame, so a whole
// window of chunks arriving at once is spread across frames instead of stalling one.
const CANVAS_CHUNK_BUILD_BUDGET_MS = 8;

/**
 * Starts a new generation for a chunk. A build only lands if it is still the newest
 * when its turn comes, so a chunk rebuilt or removed while an older build was waiting
 * never has that older build drawn over it.
 */
function bumpChunkBuildGen(instance, chunkId) {
    if(!instance.chunkBuildGens) {
        instance.chunkBuildGens = {};
    }

    const gen = (instance.chunkBuildGens[chunkId] || 0) + 1;

    instance.chunkBuildGens[chunkId] = gen;

    return gen;
}

function isCurrentChunkBuild(instance, chunkId, gen) {
    return !!instance.chunkBuildGens && instance.chunkBuildGens[chunkId] === gen;
}

function queueChunkBuildJob(instance, job) {
    if(!instance.chunkBuildJobs) {
        instance.chunkBuildJobs = [];
    }

    instance.chunkBuildJobs.push(job);
}

function runChunkBuildJobs(instance) {
    const jobs = instance.chunkBuildJobs;

    if(!jobs || jobs.length == 0) {
        return;
    }

    const start = performance.now();

    do {
        const job = jobs.shift();

        try {
            job();
        } catch(err) {
            console.error("scroll3d: chunk build failed", err);
        }
    } while(jobs.length > 0 && performance.now() - start < CANVAS_CHUNK_BUILD_BUDGET_MS);
}

/**
 * Loads every image a canvas chunk draws, in parallel, so the build itself can be
 * synchronous. Returns null when everything is already cached.
 */
function preloadCanvasChunkImages(data) {
    const defTx = data.defTexture || {};
    const seen = new Set();
    const loads = [];

    const want = function(name, which) {
        if(!name) {
            return;
        }

        const key = name + "|" + which;

        if(seen.has(key)) {
            return;
        }

        seen.add(key);

        const source = tileImageSource(name, which);

        if(source && !tileTextures[source.id]) {
            loads.push(loadTileImageAsync(name, which));
        }
    };

    want(defTx.middle, "default");

    for(let x = 0; x < data.data.length; x++) {
        for(let z = 0; z < data.data.length; z++) {
            const obj = data.data[x][z];

            if(!obj) {
                continue;
            }

            const useTop = obj.top || defTx.top || null;

            if(useTop) {
                want(useTop, "default");
                want(useTop, "bump");

                if(obj.masks) {
                    for(const edge in obj.masks) {
                        want(obj.masks[edge], "default");
                    }
                }
            }

            want(obj.middle || defTx.middle || null, "default");
        }
    }

    return loads.length > 0 ? Promise.all(loads) : null;
}

async function doWorkCanvasChunk(instance, data, callback) {
    const rOrder = data.rOrder ? data.rOrder : "0";
    const chunkId = data.x + ":" + data.y + ":" + rOrder;
    const gen = bumpChunkBuildGen(instance, chunkId);

    const pending = preloadCanvasChunkImages(data);

    if(pending) {
        await pending;
    }

    if(!isCurrentChunkBuild(instance, chunkId, gen)) {
        callback();
        return;
    }

    queueChunkBuildJob(instance, function() {
        if(isCurrentChunkBuild(instance, chunkId, gen)) {
            buildCanvasChunk(instance, data);
        }

        callback();
    });
}

function buildCanvasChunk(instance, data) {

    let rOrder = "0";

    if(data.rOrder) {
        rOrder = data.rOrder;
    }

    let hasWater = false;

    // Which liquid this chunk's water tiles draw, or null if they disagree. A chunk is
    // one draw call and one liquid, so a chunk of lava is one mesh.
    let chunkLiquidId = "water";

    const x = data.x;
    const y = data.y;

    const chunkId = x + ":" + y + ":" + rOrder;
    const canvasId = chunkId + ":" + instance.id;

    let uniqueSideTextures = [];

    const defTx = data.defTexture || {};

    if(defTx.middle) {
        uniqueSideTextures.push(defTx.middle);
    }

    for(let x = 0; x < data.data.length; x++) {
        for(let z = 0; z < data.data.length; z++) {
            const obj = data.data[x][z];

            if(!obj) {
                continue;
            }

            if(obj.middle && uniqueSideTextures.indexOf(obj.middle) == -1) {
                uniqueSideTextures.push(obj.middle);
            }
        }
    }

    const atlasWidth = instance.chunkSize * useTextureSize;
    const atlasHeight = atlasWidth + uniqueSideTextures.length * useTextureSize; // maybe add in bottom textures at some point, ignoring for now

    const canvasItems = {
        tx: document.createElement("canvas"),
        bm: document.createElement("canvas"),
        lm: null
    };

    chunkCanvases[canvasId] = canvasItems;

    canvasItems.tx.width = atlasWidth;
    canvasItems.tx.height = atlasHeight;

    canvasItems.bm.width = atlasWidth;
    canvasItems.bm.height = atlasHeight;

    const ctx = canvasItems.tx.getContext("2d");
    const ctxBM = canvasItems.bm.getContext("2d");

    let sideIndicies = {};
    let sideIdxCtr = 0;

    for(let x = 0; x < data.data.length; x++) {
        for(let z = 0; z < data.data.length; z++) {
            const obj = data.data[x][z];

            if(!obj) {
                continue;
            }

            if(obj.middle && uniqueSideTextures.indexOf(obj.middle) == -1) {
                uniqueSideTextures.push(obj.middle);
            }

            const useTop = obj.top || defTx.top || null;
            
            if(useTop) {
                const dx = x * useTextureSize;
                const dy = z * useTextureSize;

                const topImg = getTileImage(useTop, "default");
                const topBM = getTileImage(useTop, "bump");

                if(topImg) {
                    ctx.drawImage(topImg, dx, dy, useTextureSize, useTextureSize);

                    if(topBM) {
                        ctxBM.drawImage(topBM, dx, dy, useTextureSize, useTextureSize);
                    }

                    // masks

                    if(obj.masks) {
                        if(obj.masks.top) {
                            drawMaskedTexture(ctx, obj.masks.top, "side", dx, dy, useTextureSize, MASK_ROTS.top);
                        }

                        if(obj.masks.bottom) {
                            drawMaskedTexture(ctx, obj.masks.bottom, "side", dx, dy, useTextureSize, MASK_ROTS.bottom);
                        }

                        if(obj.masks.left) {
                            drawMaskedTexture(ctx, obj.masks.left, "side", dx, dy, useTextureSize, MASK_ROTS.left);
                        }

                        if(obj.masks.right) {
                            drawMaskedTexture(ctx, obj.masks.right, "side", dx, dy, useTextureSize, MASK_ROTS.right);
                        }



                        if(obj.masks.bottomRight) {
                            drawMaskedTexture(ctx, obj.masks.bottomRight, "corner", dx, dy, useTextureSize, MASK_ROTS.right);
                        }

                        if(obj.masks.bottomLeft) {
                            drawMaskedTexture(ctx, obj.masks.bottomLeft, "corner", dx, dy, useTextureSize, MASK_ROTS.bottom);
                        }

                        if(obj.masks.topLeft) {
                            drawMaskedTexture(ctx, obj.masks.topLeft, "corner", dx, dy, useTextureSize, MASK_ROTS.left);
                        }

                        if(obj.masks.topRight) {
                            drawMaskedTexture(ctx, obj.masks.topRight, "corner", dx, dy, useTextureSize, MASK_ROTS.top);
                        }

                    }
                }
            }

            const useSide = obj.middle || defTx.middle || null;

            if(useSide && sideIndicies[useSide] == undefined) {
                const dx = 0;
                const dy = instance.chunkSize * useTextureSize + sideIdxCtr * useTextureSize;

                sideIndicies[useSide] = sideIdxCtr;
                sideIdxCtr++;

                const sideImg = getTileImage(useSide);

                if(sideImg) {
                    ctx.drawImage(sideImg, dx, dy, useTextureSize, useTextureSize);
                }
            }
        }
    }

    const geometry = new BufferGeometry();

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    // Water geometry is collected separately from the land and becomes its own mesh
    // with its own material -- the structure the legacy chunk path has always had, and
    // which the canvas path did not. Two reasons it has to be separate here rather than
    // optional: a chunk's surface is a **baked canvas texture**, which no material can
    // animate, and the water quads sharing `uvs` with the land is what broke the uv
    // buffer when they were pushed without their own uvs. Two arrays cannot desynchronise.
    const waterPositions = [];
    const waterNormals = [];
    const waterUvs = [];
    const waterIndices = [];
    const waterShore = [];

    const txPerW = useTextureSize / atlasWidth;
    const txPerH = useTextureSize / atlasHeight;

    for(let x = 0; x < data.data.length; x++) {
        for(let z = 0; z < data.data.length; z++) {
            const obj = data.data[x][z];

            if(!obj) {
                continue;
            }

            let floorZ = obj.z || 0;


            const imgX = x * useTextureSize;
            const imgY = z * useTextureSize;

            const uv = imgCoordToUV(imgX, imgY, atlasWidth, atlasHeight, txPerH);

            const topTxX = uv.u;
            const topTxY = uv.v;

            let sideTxX = topTxX;
            let sideTxY = topTxY;

            const useSide = obj.middle || defTx.middle || null;

            let hasSide = false;

            let sideIdx = null;

            if(useSide && sideIndicies[useSide] !== undefined) {
                hasSide = true;

                sideIdx = sideIndicies[useSide];

                const sideY = atlasWidth + (sideIdx * useTextureSize);

                const uv = imgCoordToUV(0, sideY, atlasWidth, atlasHeight, txPerH);
                
                sideTxX = uv.u;
                sideTxY = uv.v;
            }

            for(let y = 0; y < WORLD_HEIGHT; y++) {
                // there is ground here
                if(y <= floorZ) {
                    for (const {dir, corners, uvRow, altcorners, slopes, smdepress} of TEXTURE_FACES) {
                        // uvRow is read below by the water branch, to tell a liquid
                        // surface's top face from its walls: only the top face has a
                        // shoreline, so the shore mask is only computed there.

                        const ux = x + dir[0];
                        const uy = y + dir[1];
                        const uz = z + dir[2];

                        const neighbor = getChunkTileNeighbor(
                            data.data,
                            ux,
                            uy,
                            uz,
                            obj.isDepressed
                        );

                        let shouldSkip = false;

                        // per-face, same reasoning as addChunkObPart - a sticky flag force-emits
                        // and skirts every later face/layer of the tile
                        let waterNeighbor = false;

                        if(neighbor && neighbor != -1) {
                            if(!neighbor.isWater) {
                                neighbor.isWater = false;
                            } else {
                                waterNeighbor = true;
                            }

                            if(!obj.isWater) {
                                obj.isWater = false;
                            }

                            shouldSkip = true;

                            
                            if(obj.isWater != neighbor.isWater) {
                                shouldSkip = false;
                            }

                            if(shouldSkip) {
                                if((obj.slope || neighbor.slope) && (obj.slope != neighbor.slope)) {
                                    //shouldSkip = false;
                                }
                            }
                        } else {
                            if(data.noSides && uvRow != 2 && neighbor != -1) {
                                shouldSkip = true;
                            }
                        }

                        if(obj.isWater) {
                            hasWater = true;

                            // Which liquid these tiles draw. Every water tile in a chunk
                            // has to agree, because a chunk's water is one mesh with one
                            // material; a chunk that mixes liquids names none and gets the
                            // default, which is more useful than refusing to draw it.
                            const tileLiquid = obj.liquid || "water";

                            if(tileLiquid !== chunkLiquidId) {
                                chunkLiquidId = null;
                            }
                        }

                        if(waterNeighbor) {
                            shouldSkip = false;
                        }


                        if(!shouldSkip) {
                            let ndx = positions.length / 3;

                            let usecor = corners;

                            if(obj.isWater && y == floorZ) {
                                usecor = altcorners;
                            }

                            if(obj.isDepressed) {
                                usecor = smdepress;
                            }

                            if(obj.slope && slopes[obj.slope]) {
                                usecor = slopes[obj.slope];
                            }

                            if(obj.isWater) {

                                // **Only the top face, at the tile's own top layer.** This is the
                                // legacy path's rule (`if(uvRow != 2) continue`) and it is what makes
                                // a water tile exactly one quad. It has to be explicit: the skip
                                // logic above decides whether water and land *meet* and it does not
                                // filter this out, so without the guard the branch fires once per
                                // face per layer all the way down and a submerged tile emits a
                                // stack of coincident quads plus vertical sheets where its walls
                                // are.
                                if(uvRow === 2 && y === floorZ) {
                                    // One shore mask per edge of the tile, so foam lands on the
                                    // edges that face land and not on the ones facing open water.
                                    // A neighbour **outside the chunk counts as water**: guessing
                                    // land there would draw a line of foam along every chunk
                                    // boundary in mid-ocean.
                                    const edgeShore = [0, 0, 0, 0];

                                    for(let e = 0; e < SHORE_EDGE_OFFSETS.length; e++) {
                                        const nx = x + SHORE_EDGE_OFFSETS[e][0];
                                        const nz = z + SHORE_EDGE_OFFSETS[e][1];

                                        if(nx < 0 || nz < 0 || nx >= data.data.length || nz >= data.data.length) {
                                            continue;
                                        }

                                        const edgeTile = data.data[nx][nz];

                                        if(edgeTile && !edgeTile.isWater) {
                                            edgeShore[e] = 1;
                                        }
                                    }

                                    const waterNdx = waterPositions.length / 3;

                                    // **`altcorners`, hardcoded, and that is the entire height
                                    // story.** Its y is 0.9 in a 1.0-high tile -- a tenth below
                                    // the neighbouring ground -- which is exactly where the legacy
                                    // renderer put its water, and the height this was asked to
                                    // match.
                                    //
                                    // **Not `usecor`, which was the first attempt and was wrong.**
                                    // `usecor` starts as `altcorners` for a water tile and is then
                                    // overwritten by the `isDepressed` and `slope` checks below it,
                                    // so a tile with any slope resolves to the slope's corner set --
                                    // whose y runs 1..2, a full tile above where water belongs. That
                                    // is why the surface measured 2.0 instead of 1.8. The legacy path
                                    // hardcodes `altcorners` for water for the same reason: a liquid
                                    // surface is flat, and the tile's terrain shaping does not apply
                                    // to it.
                                    for (const {pos, uv} of altcorners) {
                                        waterPositions.push(pos[0] + x, pos[1] + y, pos[2] + z);
                                        waterNormals.push(...dir);

                                        // Tile-local uvs (0..1 across the tile), not atlas
                                        // coordinates: the surface is shaded by its own material,
                                        // and the shoreline needs the distance to each edge, which
                                        // atlas coordinates cannot express.
                                        waterUvs.push(uv[0], uv[1]);

                                        waterShore.push(edgeShore[0], edgeShore[1], edgeShore[2], edgeShore[3]);
                                    }

                                    waterIndices.push(
                                        waterNdx, waterNdx + 1, waterNdx + 2,
                                        waterNdx + 2, waterNdx + 1, waterNdx + 3
                                    );
                                }
                            } else {
                                for (const {pos, uv} of usecor) {
                                    positions.push(pos[0] + x, pos[1] + y, pos[2] + z);
                                    normals.push(...dir);

                                    let txX = sideTxX;
                                    let txY = sideTxY;



                                    if(uvRow == 2 || !hasSide) {
                                        txX = topTxX;
                                        txY = topTxY;
                                    }

                                    const xInTile = uv[0] * txPerW;
                                    const yInTile = uv[1] * txPerH;

                                    const uvx = txX + xInTile;
                                    const uvy = txY + yInTile;

                                    uvs.push(uvx, uvy);
                                }

                                indices.push(
                                    ndx, ndx + 1, ndx + 2,
                                    ndx + 2, ndx + 1, ndx + 3
                                );

                                if((waterNeighbor && y > 0) || obj.slope) {

                                    ndx = positions.length / 3;

                                    for (const {pos, uv} of corners) {


                                        let uyy = (pos[1] + y) - 1;

                                        if(obj.slope) {
                                            uyy = pos[1] + y;
                                        }

                                        positions.push(pos[0] + x, uyy, pos[2] + z);
                                        normals.push(...dir);


                                        let uvx = topTxX + uv[0];
                                        let uvy = topTxY + uv[1];

                                        uvs.push(uvx, uvy);
                                    }
    
                                    indices.push(
                                        ndx, ndx + 1, ndx + 2,
                                        ndx + 2, ndx + 1, ndx + 3
                                    );
                                }
                            }
                        }
                    }
                }
            }
        }
    }


    // A water tile must produce exactly one quad per surface face. Nothing checked
    // this before, and the uv buffer once drifted out of step with the positions while
    // every count still looked plausible -- so it is asserted rather than assumed.
    if(waterShore.length !== waterUvs.length * 2 || waterUvs.length / 2 !== waterPositions.length / 3) {
        console.warn("scroll3d: water buffers are not in step", {
            positions: waterPositions.length / 3,
            uvs: waterUvs.length / 2,
            shore: waterShore.length / 4
        });
    }

    const positionNumComponents = 3;
    const normalNumComponents = 3;
    const uvNumComponents = 2;
            
    geometry.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(positions), positionNumComponents));

    geometry.setAttribute(
        "normal",
        new BufferAttribute(new Float32Array(normals), normalNumComponents));

    geometry.setAttribute(
        "uv",
        new BufferAttribute(new Float32Array(uvs), uvNumComponents));

    geometry.setIndex(indices);

    geometry.scale(2, 2, 2);

    geometry.normalsNeedUpdate = true;
    geometry.computeVertexNormals();

    // ==== CREATE TEXTURE & MESH ====
    const diffuseTexture = new CanvasTexture(canvasItems.tx);
    diffuseTexture.wrapS = RepeatWrapping;
    diffuseTexture.wrapT = RepeatWrapping;
    diffuseTexture.anisotropy = instance.renderer.capabilities.getMaxAnisotropy();
    diffuseTexture.minFilter = LinearMipmapLinearFilter;
    diffuseTexture.generateMipmaps = true;
    diffuseTexture.colorSpace = USE_COLORSPACE;


    // ==== CREATE TEXTURE & MESH ====
    const bmTexture = new CanvasTexture(canvasItems.bm);
    bmTexture.wrapS = RepeatWrapping;
    bmTexture.wrapT = RepeatWrapping;
    bmTexture.anisotropy = instance.renderer.capabilities.getMaxAnisotropy();
    bmTexture.minFilter = LinearMipmapLinearFilter;
    bmTexture.generateMipmaps = true;
    bmTexture.colorSpace = USE_COLORSPACE;

    let material = null;

    // Create material for chunk - apply toy mode plastic look when enabled
    if(instance.toyModeEnabled) {

        material = new MeshPhongMaterial({
            map: diffuseTexture,
            color: instance.sunColor,                   // keep base texture colors true
            specular: LightenDarkenColor(instance.sunColor, -230),     // strong white specular for shiny highlights
            shininess: 500,
            bumpMap: bmTexture,
            bumpScale: 0.45
        });

    } else {
        material = new MeshLambertMaterial({ 
            map: diffuseTexture,
            bumpMap: bmTexture,
            bumpScale: 0.45
        });
    }
    

    const mesh = new Mesh(geometry, material);

    // A canvas chunk bakes its surface into two per-chunk CanvasTextures. The engine
    // disposes the material and geometry when the chunk is removed, but a material never
    // disposes its own maps, so these have to be released explicitly or every chunk
    // unload leaks its texture memory. Legacy chunks use a shared atlas and set no
    // ownedTextures.
    mesh.userData.ownedTextures = [diffuseTexture, bmTexture];

    const meshX = Math.round((data.x * instance.chunkSize) * 2);
    const meshY = Math.round((data.y * instance.chunkSize) * 2);

    mesh.position.set(meshX, 0, meshY);

    mesh.receiveShadow = true;

    if(data.castShadow != undefined) {
        mesh.castShadow = data.castShadow;
    } else {
        mesh.castShadow = true;
    }

    // Apply per-material shadow bias for chunks to fix seam artifacts
    applyChunkShadowBias(mesh, instance);

    instance.removeChunk(data.x, data.y, rOrder, 500);

    // The chunk's water, as its own mesh under the same `"w"` suffix the legacy path
    // and removeChunk() already use -- so removal, disposal and the chunk lifecycle
    // need no change at all.
    let waterMesh = null;

    if(hasWater && waterPositions.length > 0) {
        waterMesh = createChunkWaterMesh(
            instance,
            waterPositions,
            waterNormals,
            waterUvs,
            waterShore,
            waterIndices,
            data,
            chunkLiquidId
        );
    }

    instance.chunks[chunkId] = mesh;
    instance.scene.add(mesh);
    instance.hitTestObjects.push(mesh);

    if(waterMesh) {
        const waterChunkId = chunkId + "w";

        instance.chunks[waterChunkId] = waterMesh;
        instance.scene.add(waterMesh);
        instance.hitTestObjects.push(waterMesh);
    }

    clearAllParticleSystems(instance);

    // The refractive plane used to be built from here, conditionally, which made whether
    // a scene had one depend on whether a chunk happened to be re-added at the right
    // moment. Water is the per-chunk mesh above now, so the plane is gone from this path
    // rather than switched off -- see setWater(), which is deprecated and kept only for
    // callers that still ask for it directly.
}

/** Where a tile texture's image comes from, or null when the atlas has none. */
function tileImageSource(name, which = "default") {

    let mapProp = "src";

    if(which == "bump") {
        mapProp = "bumpmap";
    }

    if(which == "light") {
        mapProp = "lightmap";
    }

    const txDef = cavasTextureAtlas[name];

    if(!txDef) {
        return null;
    }

    const src = txDef[mapProp];

    if(!src) {
        return null;
    }

    return { id: name + "." + mapProp, src: src };
}

/** A tile texture's image if it is already loaded, else null. */
function getTileImage(name, which = "default") {
    const source = tileImageSource(name, which);

    return source ? (tileTextures[source.id] || null) : null;
}

/**
 * Loads a tile texture's image once. Concurrent requests share one load, and a failed
 * load resolves null (and is retried next time) rather than leaving a chunk waiting forever.
 */
function loadTileImageAsync(name, which = "default") {
    const source = tileImageSource(name, which);

    if(!source) {
        return Promise.resolve(null);
    }

    const cache = tileTextures;

    if(cache[source.id]) {
        return Promise.resolve(cache[source.id]);
    }

    let pending = tileImageLoads.get(source.id);

    if(!pending) {
        const loads = tileImageLoads;

        pending = loadImageAsync(source.src).then(function(img) {
            cache[source.id] = img;
            return img;
        }, function() {
            console.warn("scroll3d: tile texture failed to load", source.src);
            return null;
        }).finally(function() {
            loads.delete(source.id);
        });

        loads.set(source.id, pending);
    }

    return pending;
}

export function loadImageAsync(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            resolve(img);
        };
        img.onerror = (err) => reject(err);
        img.src = src;
    });
}

/**
 * A gradient alpha mask the size of one tile, drawn once and kept as a canvas.
 * It used to be round-tripped through a PNG data URL and an Image decode, which made
 * every first use of a mask an asynchronous wait in the middle of a chunk build.
 */
function getGradientMask(type = "side", blendWidth = 0.2, soften = 1.5) {
    const maskName = `s3dgrad_${type}_${blendWidth}_${soften}`;
    if (tileTextures[maskName]) {
        return tileTextures[maskName];
    }

    const canvas = document.createElement("canvas");
    canvas.width = useTextureSize;
    canvas.height = useTextureSize;

    const context = canvas.getContext("2d");
    const imgData = context.createImageData(useTextureSize, useTextureSize);
    const data = imgData.data;

    const total = useTextureSize - 1;
    const fadeStart = 1 - blendWidth; // where fade begins (normalized)

    for (let y = 0; y < useTextureSize; y++) {
        for (let x = 0; x < useTextureSize; x++) {
            let dist;

            if (type === "side") {
                // side: horizontal distance 0 → 1
                dist = x / total;
            } else if (type === "corner") {
                // corner: diagonal distance 0 → 1
                dist = (x + y) / (2 * total);
            } else {
                dist = 1; // default fully opaque
            }

            let alpha;
            if (dist < fadeStart) {
                alpha = 0; // fully transparent zone
            } else {
                let fadeProgress = (dist - fadeStart) / blendWidth;
                alpha = Math.min(Math.pow(fadeProgress, soften), 1);
            }

            let i = (y * useTextureSize + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = 255; // white base
            data[i + 3] = Math.floor(alpha * 255);     // alpha channel
        }
    }

    context.putImageData(imgData, 0, 0);
    tileTextures[maskName] = canvas;
    return canvas;
}


async function generateSideMask() {

    const maskName = "s3dgradside";

    if(tileTextures[maskName]) {
        return tileTextures[maskName];
    }

    genTexCanvas.width = useTextureSize;
    genTexCanvas.height = useTextureSize;

    const imgData = genTexContext.createImageData(useTextureSize, useTextureSize);
    const data = imgData.data;

    let transparentPortion = 0.8; // 80% fully transparent
    let fadeStart = useTextureSize * transparentPortion;

    for(let y = 0; y < useTextureSize; y++) {
        for(let x = 0; x < useTextureSize; x++) {
            let alpha;
            if (x < fadeStart) {
                alpha = 0; // fully transparent region
            } else {
                let fadeProgress = (x - fadeStart) / (useTextureSize - fadeStart);
                alpha = fadeProgress; // 0 → 1 over the fade zone
            }

            //alpha = Math.pow(fadeProgress, 1.5); // tweak 1.0 (linear) → 3.0 (very soft)

            let i = (y * useTextureSize + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = 255;
            data[i + 3] = Math.floor(alpha * 255);
        }
    }

    genTexContext.putImageData(imgData, 0, 0);
    const src = genTexCanvas.toDataURL("image/png");


    const img = await loadImageAsync(src);
    tileTextures[maskName] = img;


    return img;
}

async function generateCornerMask() {
    genTexCanvas.width = useTextureSize;
    genTexCanvas.height = useTextureSize;

    const imgData = genTexContext.createImageData(useTextureSize, useTextureSize);
    const data = imgData.data;

    for(let y = 0; y < useTextureSize; y++) {
        for(let x = 0; x < useTextureSize; x++) {
            let alpha = (x + y) / (2 * (useTextureSize - 1));
            let i = (y * useTextureSize + x) * 4;
            data[i] = data[i + 1] = data[i + 2] = 255;
            data[i + 3] = Math.floor(alpha * 255);
        }
    }

    genTexContext.putImageData(imgData, 0, 0);
    const src = genTexCanvas.toDataURL("image/png");


    const img = await loadImageAsync(src);
    return img;
}

async function generateNoiseMask() {
    genTexCanvas.width = useTextureSize;
    genTexCanvas.height = useTextureSize;

    const imgData = genTexContext.createImageData(useTextureSize, useTextureSize);
    const data = imgData.data;

    for (let i = 0; i < useTextureSize * useTextureSize; i++) {
        let v = Math.floor(Math.random() * 255);
        data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 255;
        data[i * 4 + 3] = v;
    }

    genTexContext.putImageData(imgData, 0, 0);
    const src = genTexCanvas.toDataURL("image/png");


    const img = await loadImageAsync(src);
    return img;
}

function drawMaskedTexture(ctx, neighborTex, mask, x, y, size, rotation) {

    const maskName = neighborTex + "." + mask + "." + rotation.toFixed(3);

    if(tileTextures[maskName]) {
        ctx.drawImage(tileTextures[maskName], x, y, size, size);
        return;
    }

    // Preloaded by preloadCanvasChunkImages before the chunk build runs.
    const neighborTexture = getTileImage(neighborTex);

    if(!neighborTexture) {
        return;
    }

    let maskTx = null;

    if(mask == "side") {
        maskTx = getGradientMask("side", 0.35);
    }

    if(mask == "corner") {
        maskTx = getGradientMask("corner", 0.18);
    }
    
    if(!maskTx) {
        return;
    }

    // Kept as a canvas: drawImage takes one directly, so no PNG encode and Image decode.
    const img = document.createElement("canvas");
    img.width = size;
    img.height = size;

    const imgContext = img.getContext("2d");

    imgContext.drawImage(neighborTexture, 0, 0, size, size);

    imgContext.globalCompositeOperation = "destination-in";

    imgContext.save();
    imgContext.translate(size / 2, size / 2);
    imgContext.rotate(rotation);

    imgContext.drawImage(maskTx, -size /2, -size / 2, size, size);
    imgContext.restore();

    imgContext.globalCompositeOperation = "source-over";

    tileTextures[maskName] = img;


    //return img;

    ctx.drawImage(img, x, y, size, size);

    /*

    ctx.save();
    ctx.translate(x + size/2, y + size/2);
    ctx.rotate(rotation);

    ctx.drawImage(mask, -size/2, -size/2, size, size);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(neighborTex, x, y, size, size);
    ctx.restore();*/

    //ctx.drawImage(neighborTex, x, y, size, size);

    

    /*
    //ctx.save();
    //ctx.translate(x + size/2, y + size/2);
    //ctx.rotate(rotation);

    // --- Pass 1: Draw the neighbor tile ---
    ctx.drawImage(neighborTex, -size/2, -size/2, size, size);

    // --- Pass 2: Apply the mask ---
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(mask, -size/2, -size/2, size, size);

    // --- Restore normal drawing mode ---
    ctx.restore();
    ctx.globalCompositeOperation = "source-over";*/
}


function imgCoordToUV(x, y, width, height, txPerH) {



    return {
        u: x / width,
        v: (height - y / height) - txPerH
    };
}

export function setChunkTextureAtlas(atlas) {
    cavasTextureAtlas = atlas;
    tileTextures = {};
    tileImageLoads = new Map();
}

// Animation level of detail. Entities outside the camera frustum are frozen, and
// on-screen ones step their animation less often the further away they are. Skipped
// frames accumulate their delta so playback speed stays correct.
const BM_ANIM_NEAR_RATIO = 0.5;     // fraction of chunkSize animated every frame
const BM_ANIM_MID_RATIO = 1.0;      // fraction of chunkSize animated every 2nd frame
const BM_ANIM_FAR_STRIDE = 3;       // beyond that, every 3rd frame

const animFrustum = new Frustum();
const animFrustumMatrix = new Matrix4();
const animBoundsSphere = new Sphere();

let animFrustumValid = false;
let animFrameCounter = 0;

/**
 * Per-frame setup for the object update pass. Builds the camera frustum once so
 * individual objects only pay for a sphere test.
 */
function beginObjectUpdatePass(instance) {
    animFrameCounter++;
    animFrustumValid = false;

    const camera = instance.activeCamera;

    if(!camera) {
        return;
    }

    // In XR the real view frustum is the union of the eye cameras, so skip the test there
    if(instance.renderer && instance.renderer.xr && instance.renderer.xr.isPresenting) {
        return;
    }

    camera.updateMatrixWorld();
    animFrustumMatrix.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix);
    animFrustum.setFromProjectionMatrix(animFrustumMatrix);

    animFrustumValid = true;
}

function isObjectOnScreen(obj) {
    if(!animFrustumValid || !obj.object) {
        return true;
    }

    const extent = Math.max(obj.width || 1, obj.height || 1, obj.rawTallness || 1);

    animBoundsSphere.center.copy(obj.object.position);
    animBoundsSphere.radius = (extent + 1) * 2;

    return animFrustum.intersectsSphere(animBoundsSphere);
}

function getAnimationStride(instance, dist) {
    if(dist <= instance.chunkSize * BM_ANIM_NEAR_RATIO) {
        return 1;
    }

    if(dist <= instance.chunkSize * BM_ANIM_MID_RATIO) {
        return 2;
    }

    return BM_ANIM_FAR_STRIDE;
}

function updateObjectLoop(instance, obj, delta) {

    // instanced bm objects are static by construction: nothing to animate or flicker
    if(obj.bmBatch) {
        return;
    }

    const dist = distBetweenPoints(obj.x, obj.y, instance.centerPosition.x, instance.centerPosition.y);

    if(dist > instance.chunkSize * 2) {
        return;
    }

    if(obj.type == "pointlight") {
        if(obj.flickers) {
            const light = obj.object.children[0];

            if(light) {
                // set the light between 80% and 120% of its intensity setting
                light.intensity = obj.intensity * (0.8 + Math.random() * 0.4);
            }
        }
    }

    if(obj.subType && obj.subType == "bm" && obj.mesh) {

        let totalAnimations = obj.bmAnimationsRef;

        if(totalAnimations == undefined || totalAnimations == null) {
            totalAnimations = Object.keys(obj.mesh.bmDat.animations).length;
            obj.bmAnimationsRef = totalAnimations;
        }
        

        if(totalAnimations > 0) {
            if(obj.animation) {
                if(obj.mesh.bmDat.animations[obj.animation]) {
                    obj.mesh.bmDat.animation = obj.animation;
                } else {
                    obj.mesh.bmDat.animation = null;
                }
            } else {
                obj.mesh.bmDat.animation = null;
            }

            if(obj.mesh.animate) {
                stepBMAnimation(instance, obj, delta, dist);
            }
        }

        
    }
}

function refreshObjectLoopMembership(obj) {
    if(!obj || !obj.instance || !obj.instance.activeUpdateObjects) {
        return;
    }

    const hasAnimations = obj.subType == "bm" && obj.mesh && obj.mesh.bmDat
        && obj.mesh.bmDat.animations && Object.keys(obj.mesh.bmDat.animations).length > 0;
    const needsUpdate = (obj.type == "pointlight" && obj.flickers) || hasAnimations;

    if(needsUpdate) {
        obj.instance.activeUpdateObjects.add(obj);
    } else {
        obj.instance.activeUpdateObjects.delete(obj);
    }
}

function stepBMAnimation(instance, obj, delta, dist) {

    if(!isObjectOnScreen(obj)) {
        obj.bmAnimAccum = 0;
        return;
    }

    obj.bmAnimAccum = (obj.bmAnimAccum || 0) + delta;

    const stride = getAnimationStride(instance, dist);

    if(stride > 1) {
        if(obj.bmAnimPhase == undefined) {
            // spreads updates across frames so far-away entities don't all step together
            obj.bmAnimPhase = Math.floor(Math.random() * BM_ANIM_FAR_STRIDE);
        }

        if((animFrameCounter + obj.bmAnimPhase) % stride != 0) {
            return;
        }
    }

    obj.mesh.animate(obj.bmAnimAccum);
    obj.bmAnimAccum = 0;
}

function onVisibilityChange() {
    if (document.hidden) {
        windowFocused = false;
    } else {
        windowFocused = true;
    }

    onResize();
}

function pollGamepads() {

    if(!windowFocused) {
        return;
    }

    GPH.forcePoll();
}

/**
 * A colour string from a tile payload, or null when the value is not one.
 *
 * The canvas chunk path names a tile's surface with an **atlas id** (`mycity:water`), and
 * `THREE.Color` cannot parse an id -- it warns and returns white. Legacy payloads instead
 * carried a CSS colour in the same field. Testing the string here lets a payload that has
 * real colours keep them, and sends only the rest to `defaultWaterColor`, rather than
 * feeding an id to `new Color` and painting the surface white once per tile.
 *
 * The accepted forms are the ones `THREE.Color.setStyle` understands: hex, `rgb()`/`hsl()`
 * and the 148 CSS colour names it carries.
 */
function parseTileColor(value) {
    if(typeof value !== "string") {
        return null;
    }

    const text = value.trim();

    if(!text) {
        return null;
    }

    if(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text)) {
        return text;
    }

    if(/^rgba?\(/i.test(text) || /^hsla?\(/i.test(text)) {
        return text;
    }

    if(Color.NAMES[text.toLowerCase()] !== undefined) {
        return text;
    }

    return null;
}

/**
 * Build one chunk's liquid surface as a mesh of its own.
 *
 * **This is the structural half of the water rework, and it is what makes an animated
 * surface possible at all.** Under the canvas path a chunk's land surface is a *baked
 * canvas texture*, so there is nothing for an animated material to animate; the water
 * quads have to leave the land's geometry and become their own mesh before they can have
 * a material of their own. The legacy chunk path has always worked this way, and this is
 * the canvas path catching up. The chunk's land canvas still contains the water tile
 * images it always did; nothing samples those cells now, which costs a little wasted
 * atlas space and no correctness.
 *
 * It is also why the uv desynchronisation that used to live in the water branch cannot
 * come back: those uvs are a separate array now, so they cannot drift out of step with
 * the land's positions however the branch is changed later. The caller asserts that.
 *
 * The mesh follows the legacy path's conventions exactly, because `removeChunk()` and
 * `removeObjectFromThree()` already handle them:
 *
 * - It is stored under the chunk id with a `"w"` suffix, which is where `removeChunk()`
 *   looks for a chunk's water.
 * - **`userData.preserveMaterial` is set, and that is load-bearing.**
 *   `removeObjectFromThree` disposes a mesh's material unconditionally, and this
 *   material is shared by every liquid chunk in the scene -- so without this flag the
 *   first chunk removal destroys the material and every other water chunk goes black.
 * - It neither casts nor receives shadows. A liquid surface casting a shadow onto the
 *   recess it sits in reads as a dark ring around every lake, and the material is
 *   transparent-capable, so it is kept out of the shadow passes deliberately.
 *
 * The geometry is scaled and positioned exactly as the land's is, because a water tile
 * has to occupy the same world space as the tile it belongs to.
 */
function createChunkWaterMesh(instance, positions, normals, uvs, shore, indices, data, liquidId) {
    const geometry = new BufferGeometry();

    geometry.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(positions), 3));

    geometry.setAttribute(
        "normal",
        new BufferAttribute(new Float32Array(normals), 3));

    geometry.setAttribute(
        "uv",
        new BufferAttribute(new Float32Array(uvs), 2));

    // The per-edge shore mask. Interpolated as a `vec4` across the quad, which is what
    // lets the fragment shader put foam on the edges that face land and leave the ones
    // facing open water clean -- so a river gets banks on both sides and a bay gets
    // foam only where it meets the shore.
    geometry.setAttribute(
        SHORE_ATTRIBUTE,
        new BufferAttribute(new Float32Array(shore), 4));

    geometry.setIndex(indices);

    // The same doubling the land geometry gets, then the same chunk-origin offset. Both
    // are required for the water to land on its own tiles.
    geometry.scale(2, 2, 2);

    geometry.normalsNeedUpdate = true;

    let material;

    if(instance.chunkWaterMode === "simple") {
        const colors = [];
        // The colour a tile with no colour of its own gets. `defaultWaterColor` is the
        // host's (see `setDefaultWaterColor`); the constant is the engine's own water.
        const fallbackColor = new Color(instance.defaultWaterColor || DEF_SIMPLE_WATER_COLOR);

        for(let vertex = 0; vertex < positions.length; vertex += 12) {
            const tileX = Math.floor((positions[vertex] + positions[vertex + 9]) / 2) + (data.haloOffset || 0);
            const tileY = Math.floor((positions[vertex + 2] + positions[vertex + 11]) / 2) + (data.haloOffset || 0);
            const tile = data.data[tileX] && data.data[tileX][tileY];
            // Per-tile colours when the payload carries them; the fallback when it names a
            // texture instead (the canvas path's usual shape) -- see `parseTileColor`.
            const tileColor = parseTileColor(tile && tile.top) || parseTileColor(data.defTexture.top);
            const color = tileColor ? new Color(tileColor) : fallbackColor;

            for(let corner = 0; corner < 4; corner++) {
                colors.push(color.r, color.g, color.b);
            }
        }

        geometry.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
        material = new MeshStandardMaterial({
            vertexColors: true,
            transparent: true,
            opacity: instance.defaultWaterOpacity
        });
    } else {
        material = instance.getLiquidMaterial(liquidId);
    }

    const mesh = new Mesh(geometry, material);

    mesh.userData.preserveMaterial = instance.chunkWaterMode !== "simple";

    const meshX = Math.round((data.x * instance.chunkSize) * 2);
    const meshY = Math.round((data.y * instance.chunkSize) * 2);

    mesh.position.set(meshX, 0, meshY);

    // Nudged up by the same hair the legacy path nudges its overlay chunks by. The land's
    // floor under a water tile is at this exact height, so without it the two are coplanar
    // and the result depends on draw order and the depth function rather than on anything
    // intended. Land draws first at renderOrder 0, so "a hair above" is unambiguous.
    mesh.position.y = 0.002;

    mesh.castShadow = false;
    mesh.receiveShadow = false;

    // Drawn after the opaque land it sits inside. Harmless while the liquid is opaque,
    // because depth testing hides it either way, and necessary once `opacity` is lowered:
    // this engine draws no floor under a water tile's recess, so a blending surface has
    // to be composited deliberately rather than by chance.
    mesh.renderOrder = 1;

    return mesh;
}

function createLegacyChunkMesh(positions, normals, uvs, indices, x, y, chunkSize, castShadow, materialOverride) {    const cellgeo = new BufferGeometry();

    const positionNumComponents = 3;
    const normalNumComponents = 3;
    const uvNumComponents = 2;
            
    cellgeo.setAttribute(
        "position",
        new BufferAttribute(new Float32Array(positions), positionNumComponents));

    cellgeo.setAttribute(
        "normal",
        new BufferAttribute(new Float32Array(normals), normalNumComponents));

    cellgeo.setAttribute(
        "uv",
        new BufferAttribute(new Float32Array(uvs), uvNumComponents));

    cellgeo.setIndex(indices);

    cellgeo.scale(2, 2, 2);

    cellgeo.normalsNeedUpdate = true;
    cellgeo.computeVertexNormals();

    const meshMaterial = materialOverride || curAtlasMaterial;
    const mesh = new Mesh(cellgeo, meshMaterial);
    mesh.userData.preserveMaterial = true;

    const meshX = Math.round((x * chunkSize) * 2);
    const meshY = Math.round((y * chunkSize) * 2);

    mesh.position.set(meshX, 0, meshY);

    mesh.receiveShadow = true;

    if(castShadow != undefined) {
        mesh.castShadow = castShadow;
    } else {
        mesh.castShadow = true;
    }

    return mesh;
}

export default {
    getInstance,
    getAllInstances,
    getVPPLoader,
    getOffset,
    forceResize,
    setTextureSize,
    setChunkTextureAtlas,
    setMobileOptimizedTextures,
    setUseSimplifiedAtlas,
    loadImageAsync,
    DEF_PHI,
    DEF_THETA,
    DEF_RADIUS,
    CAMERA_MODES,
    Scroll3dEngine
};