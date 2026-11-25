import React, {
  forwardRef,
  useImperativeHandle,
  useEffect,
  useRef,
} from "react";
import { StyleSheet, View } from "react-native";
import { WebView as RNWebView, WebViewMessageEvent } from "react-native-webview";
import type { WebViewProps } from "react-native-webview";
import { AVATAR_MOTION_SCRIPT, MOTION_PROFILES } from "../lib/avatar-motion";

// react-native-webview@14 ships a root index.d.ts whose generic defaults to
// `undefined`, collapsing its props to `never`. Cast back to a usable component.
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<RNWebView> }
>;

type Props = {
  avatarUrl: string;
  characterId?: string;
};

export type VRMViewerHandle = {
  postAction: (action: string) => void;
  setEmotion: (name: string, value?: number) => void;
};

const VRM_HTML = `
<!DOCTYPE html>
<html>
<head>
<meta
  name="viewport"
  content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
/>

<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent;
  }

  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
</head>

<body>

<script type="module">

const send = (type, data = {}) => {
  try {
    window.ReactNativeWebView?.postMessage(
      JSON.stringify({
        type,
        ...data
      })
    );
  } catch (e) {
    console.error("RN bridge error", e);
  }
};

window.onerror = (message, source, line, column, error) => {
  send("error", {
    stage: "window.onerror",
    message: String(message),
    source,
    line,
    column,
    stack: error?.stack || null
  });
};

window.addEventListener("unhandledrejection", event => {
  send("error", {
    stage: "unhandledrejection",
    message: String(event.reason),
    stack: event.reason?.stack || null
  });
});

send("viewerInitializing");

try {

  const THREE = await import(
    "https://esm.sh/three@0.160.0"
  );

  send("threeLoaded", {
    version: THREE.REVISION
  });

  const { GLTFLoader } = await import(
    "https://esm.sh/three@0.160.0/examples/jsm/loaders/GLTFLoader.js"
  );

  const { VRMLoaderPlugin, VRMUtils } = await import(
    "https://esm.sh/@pixiv/three-vrm@2.1.0"
  );

  send("vrmLibraryLoaded");

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    30,
    1,
    0.01,
    1000
  );

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance"
  });

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, 2)
  );

  renderer.setClearColor(0x000000, 0);

  document.body.appendChild(renderer.domElement);

  // Lighting
  const ambient = new THREE.HemisphereLight(
    0xffffff,
    0x444444,
    2.0
  );

  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(
    0xffffff,
    2.5
  );

  keyLight.position.set(2, 4, 5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(
    0xffffff,
    1.0
  );

  fillLight.position.set(-3, 2, 2);
  scene.add(fillLight);

  const loader = new GLTFLoader();

  loader.register(parser =>
    new VRMLoaderPlugin(parser)
  );

  let currentVRM = null;

  ${AVATAR_MOTION_SCRIPT}
  let motion = null;
  let loadVersion = 0;
  let motionProfile = ${JSON.stringify(MOTION_PROFILES.sakura)};
  let pendingAction = null;
  let pendingEmotion = null;
  let frameBounds = null;

  function fitCamera() {
    if (!frameBounds) return;
    const { center, size } = frameBounds;
    const halfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
    const distance = Math.max(size.y, size.x / camera.aspect) / (2 * Math.tan(halfFov)) * 1.3 + size.z / 2;
    camera.position.set(center.x, center.y, center.z + distance);
    camera.lookAt(center);
    camera.near = Math.max(0.001, distance / 100);
    camera.far = distance * 100;
    camera.updateProjectionMatrix();
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    if (!width || !height) return;

    renderer.setSize(width, height, false);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    fitCamera();

    send("resized", {
      width,
      height
    });
  }

  resize();

  window.addEventListener("resize", resize);

  function disposeVRM(vrm) {
    if (!vrm) return;

    try {
      VRMUtils.deepDispose(vrm.scene);
    } catch (e) {
      console.warn("VRM dispose failed", e);
    }

    scene.remove(vrm.scene);
  }

  function frameModel(vrm) {

    const object = vrm.scene;

    object.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(object);

    if (box.isEmpty()) {
      throw new Error("VRM bounding box is empty");
    }

    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    send("modelBounds", {
      min: {
        x: box.min.x,
        y: box.min.y,
        z: box.min.z
      },
      max: {
        x: box.max.x,
        y: box.max.y,
        z: box.max.z
      },
      size: {
        x: size.x,
        y: size.y,
        z: size.z
      },
      center: {
        x: center.x,
        y: center.y,
        z: center.z
      }
    });

    // Normalize extremely large/small models.
    const height = size.y;

    if (height > 0) {
      const targetHeight = 1.7;
      const scale = targetHeight / height;

      object.scale.setScalar(scale);

      object.updateMatrixWorld(true);
    }

    const scaledBox = new THREE.Box3()
      .setFromObject(object);

    // Put feet around y = 0.
    object.position.y -= scaledBox.min.y;

    object.updateMatrixWorld(true);

    const finalBox = new THREE.Box3()
      .setFromObject(object);

    const finalCenter = finalBox.getCenter(
      new THREE.Vector3()
    );

    const finalSize = finalBox.getSize(
      new THREE.Vector3()
    );

    frameBounds = { center: finalCenter, size: finalSize };
    fitCamera();

    send("cameraFramed", {
      camera: {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z
      },
      model: {
        x: object.position.x,
        y: object.position.y,
        z: object.position.z
      },
      scale: object.scale.x
    });
  }

  async function loadModel(url) {

    if (!url) {
      throw new Error("No VRM URL supplied");
    }

    send("loadModelStarted", {
      url
    });

    const version = ++loadVersion;
    motion = null;
    if (currentVRM) {
      disposeVRM(currentVRM);
      currentVRM = null;
    }

    send("fetchStarted", {
      url
    });

    const response = await fetch(url, {
      method: "GET",
      cache: "no-store"
    });

    send("fetchResponse", {
      status: response.status,
      ok: response.ok,
      contentType:
        response.headers.get("content-type"),
      contentLength:
        response.headers.get("content-length")
    });

    if (!response.ok) {
      throw new Error(
        "VRM HTTP " +
        response.status +
        " " +
        response.statusText
      );
    }

    const buffer =
      await response.arrayBuffer();

    send("vrmDownloaded", {
      bytes: buffer.byteLength
    });

    if (buffer.byteLength < 1000) {
      throw new Error(
        "VRM response is suspiciously small: " +
        buffer.byteLength +
        " bytes"
      );
    }

    send("gltfLoadStarted");

    const gltf = await new Promise((resolve, reject) => {

      loader.parse(
        buffer,
        "",
        resolve,
        reject
      );

    });

    send("gltfLoaded");

    const vrm = gltf.userData.vrm;

    if (!vrm) {
      throw new Error(
        "GLTF loaded but gltf.userData.vrm is missing. " +
        "VRMLoaderPlugin did not create a VRM."
      );
    }

    if (version !== loadVersion) {
      disposeVRM(vrm);
      return;
    }
    currentVRM = vrm;
    VRMUtils.rotateVRM0(vrm);

    scene.add(vrm.scene);

    send("modelAdded");

    frameModel(vrm);
    motion = createAvatarMotion(THREE, vrm, motionProfile);
    if (pendingEmotion) motion.setEmotion(pendingEmotion.name, pendingEmotion.value);
    if (pendingAction) motion.play(pendingAction);
    pendingAction = null;
    pendingEmotion = null;
    vrm.update(0);
    send("vrmLoaded", { url });

  }

  function animate(time) {

    requestAnimationFrame(animate);

    const delta = Math.min(0.05, Math.max(0, (time - (animate.lastTime ?? time)) / 1000));
    if (currentVRM && !document.hidden) {
      // Pose before VRM.update: it copies normalized bones and advances spring bones.
      motion?.update(delta);
      currentVRM.update(delta);
    }

    animate.lastTime = time;

    renderer.render(
      scene,
      camera
    );
  }

  animate(0);

  send("renderStarted");

  const handleRNMessage = async (event) => {

    try {

      const message =
        typeof event.data === "string"
          ? JSON.parse(event.data)
          : event.data;

      if (
        message?.type === "loadModel"
      ) {

        try {
          motionProfile = message.profile || motionProfile;
          await loadModel(message.url);

          send("loadModelComplete");

        } catch (error) {

          send("error", {
            stage: "loadModel",
            message:
              error?.message ||
              String(error),
            stack:
              error?.stack || null
          });

        }

      }

      if (
        message?.type === "action"
      ) {

        if (motion) {
          if (motion.play(message.action)) send("actionStarted", { action: message.action });
        } else {
          pendingAction = message.action;
        }

      }

      if (message?.type === "setEmotion") {
        if (motion) motion.setEmotion(message.name, message.value);
        else pendingEmotion = { name: message.name, value: message.value };
      }

    } catch (error) {

      send("error", {
        stage: "messageParsing",
        message:
          error?.message ||
          String(error)
      });

    }

  };

  window.addEventListener("message", handleRNMessage);
  document.addEventListener("message", handleRNMessage);

  send("viewerReady");

} catch (error) {

  send("error", {
    stage: "viewerInitialization",
    message:
      error?.message ||
      String(error),
    stack:
      error?.stack || null
  });

}

</script>

</body>
</html>
`;

export default forwardRef<VRMViewerHandle, Props>(function VRMViewer({
  avatarUrl,
  characterId = "sakura",
}, ref) {

  const webViewRef =
    useRef<RNWebView>(null);

  const readyRef = useRef(false);
  const modelReadyRef = useRef(false);
  const pendingCommandsRef = useRef<Record<string, unknown>>({});
  const profile = MOTION_PROFILES[characterId as keyof typeof MOTION_PROFILES] || MOTION_PROFILES.sakura;
  const postCommand = (command: { type: string; [key: string]: unknown }) => {
    if (modelReadyRef.current) webViewRef.current?.postMessage(JSON.stringify(command));
    else pendingCommandsRef.current[command.type] = command;
  };

  useImperativeHandle(ref, () => ({
    postAction(action: string) {
      postCommand({ type: "action", action });
    },
    setEmotion(name: string, value = 0.7) {
      postCommand({ type: "setEmotion", name, value });
    },
  }));

  useEffect(() => {
    modelReadyRef.current = false;
    if (readyRef.current && avatarUrl) {
      webViewRef.current?.postMessage(JSON.stringify({ type: "loadModel", url: avatarUrl, profile }));
    }
  }, [avatarUrl, profile]);

  const onMessage = (
    event: WebViewMessageEvent
  ) => {

    try {

      const message =
        JSON.parse(event.nativeEvent.data);

      console.log(
        "[VRM WEBVIEW]",
        message
      );

      if (message.type === "viewerReady") readyRef.current = true;
      if (message.type === "vrmLoaded" && message.url === avatarUrl) {
        modelReadyRef.current = true;
        for (const command of Object.values(pendingCommandsRef.current)) {
          webViewRef.current?.postMessage(JSON.stringify(command));
        }
        pendingCommandsRef.current = {};
      }

      if (
        message.type === "viewerReady" &&
        avatarUrl
      ) {

        webViewRef.current?.postMessage(
          JSON.stringify({
            type: "loadModel",
            url: avatarUrl,
            profile,
          })
        );

      }

      if (message.type === "error") {
        console.error(
          "[VRM ERROR]",
          message.stage,
          message.message,
          message.stack
        );
      }

    } catch {

      console.log(
        "[VRM RAW]",
        event.nativeEvent.data
      );

    }
  };

  return (
    <View style={styles.container}>

      <WebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{
          html: VRM_HTML,
          baseUrl: "https://localhost/",
        }}
        onLoadStart={() => { readyRef.current = false; modelReadyRef.current = false; }}
        javaScriptEnabled
        domStorageEnabled
        allowFileAccess
        allowUniversalAccessFromFileURLs
        mixedContentMode="always"
        onMessage={onMessage}
        onError={(event) => {
          console.error(
            "[WEBVIEW ERROR]",
            event.nativeEvent
          );
        }}
        onHttpError={(event) => {
          console.error(
            "[WEBVIEW HTTP ERROR]",
            event.nativeEvent
          );
        }}
        style={styles.webview}
      />

    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },

  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
