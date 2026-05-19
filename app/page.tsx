"use client";

import React, { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Eye,
  Layers,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls, useGLTF } from "@react-three/drei";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";

const MODEL_URLS = {
  avatar: "/models/model.glb",
  bag: "/models/school%20bag.glb",
  shoe: "/models/ayakkab%C4%B1.glb",
} as const;

type ProductId = "avatar" | "bag" | "shoe";
type ModelVariant = ProductId;

type Product = {
  id: ProductId;
  name: string;
  label: string;
  price: number;
  modelUrl: string;
  variant: ModelVariant;
  targetSize: number;
  accent: string;
  description: string;
  specs: string[];
};

type CartLine = {
  productId: ProductId;
  quantity: number;
};

const PRODUCTS: Product[] = [
  {
    id: "avatar",
    name: "Runway Avatar",
    label: "Hero Model",
    price: 180,
    modelUrl: MODEL_URLS.avatar,
    variant: "avatar",
    targetSize: 1.8,
    accent: "#00ffcc",
    description: "A centered character model tuned for smooth showroom motion and high-contrast lighting.",
    specs: ["Independent GLB clone", "Subtle breathing motion", "Orbit-ready preview"],
  },
  {
    id: "bag",
    name: "Neo School Bag",
    label: "Utility Drop",
    price: 320,
    modelUrl: MODEL_URLS.bag,
    variant: "bag",
    targetSize: 1.38,
    accent: "#20d6bf",
    description: "The original school bag asset, brightened and stabilized so the straps and panels read clearly.",
    specs: ["Material override", "Floating swing", "Contact shadow"],
  },
  {
    id: "shoe",
    name: "Cyber Runner Shoe",
    label: "New GLB",
    price: 280,
    modelUrl: MODEL_URLS.shoe,
    variant: "shoe",
    targetSize: 1.7,
    accent: "#ff0077",
    description: "The new shoe GLB is now wired into the catalog and detail view with a smooth orbit animation.",
    specs: ["New asset integrated", "Reflective tuning", "Detail page controls"],
  },
];

const SECTION_IDS = ["hero", "collection", "detail", "cart", "lookbook"] as const;
type SectionId = (typeof SECTION_IDS)[number];

const SECTION_LABELS: Record<SectionId, string> = {
  hero: "Hero",
  collection: "Collection",
  detail: "Product",
  cart: "Cart",
  lookbook: "Lookbook",
};

function formatPrice(value: number) {
  return `$${value.toFixed(0)}`;
}

function getProduct(id: ProductId) {
  return PRODUCTS.find((product) => product.id === id) ?? PRODUCTS[0];
}

class CanvasErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.warn("3D model render failed. Showing procedural fallback.", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}

function SceneLoader() {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#040404]">
      <div className="flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.24em] text-[#00ffcc]">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading 3D
      </div>
    </div>
  );
}

function FallbackModel({ variant }: { variant: ModelVariant }) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const elapsed = state.clock.getElapsedTime();
    if (!groupRef.current) return;

    groupRef.current.rotation.y = elapsed * (variant === "shoe" ? 0.65 : 0.45);
    groupRef.current.position.y = Math.sin(elapsed * 1.5) * 0.08;
  });

  if (variant === "bag") {
    return (
      <group ref={groupRef}>
        <mesh>
          <boxGeometry args={[0.92, 1.18, 0.42]} />
          <meshStandardMaterial color="#20d6bf" metalness={0.45} roughness={0.28} emissive="#00231f" />
        </mesh>
        <mesh position={[0, 0.7, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.035, 18, 56]} />
          <meshStandardMaterial color="#ff0077" metalness={0.5} roughness={0.22} emissive="#260012" />
        </mesh>
      </group>
    );
  }

  if (variant === "shoe") {
    return (
      <group ref={groupRef} rotation={[0.05, 0, -0.08]}>
        <mesh>
          <boxGeometry args={[1.36, 0.34, 0.44]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.32} roughness={0.26} />
        </mesh>
        <mesh position={[0.18, 0.24, 0]}>
          <boxGeometry args={[0.72, 0.28, 0.38]} />
          <meshStandardMaterial color="#ff0077" metalness={0.34} roughness={0.24} emissive="#260012" />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={groupRef}>
      <mesh>
        <capsuleGeometry args={[0.34, 1.1, 12, 24]} />
        <meshStandardMaterial color="#00ffcc" metalness={0.45} roughness={0.3} emissive="#00231f" />
      </mesh>
    </group>
  );
}

function tuneMaterial(material: THREE.Material, variant: ModelVariant) {
  const cloned = material.clone();

  if ("roughness" in cloned) {
    cloned.roughness = Math.min((cloned.roughness as number | undefined) ?? 0.5, 0.58);
  }

  if ("metalness" in cloned) {
    cloned.metalness = Math.max((cloned.metalness as number | undefined) ?? 0.12, 0.16);
  }

  if (variant === "bag" && cloned instanceof THREE.MeshStandardMaterial) {
    cloned.map = null;
    cloned.color = new THREE.Color("#20d6bf");
    cloned.emissive = new THREE.Color("#001f1b");
    cloned.emissiveIntensity = 0.72;
    cloned.roughness = Math.min(cloned.roughness, 0.38);
    cloned.metalness = Math.max(cloned.metalness, 0.32);
    cloned.side = THREE.DoubleSide;
  }

  if (variant === "shoe" && cloned instanceof THREE.MeshStandardMaterial) {
    cloned.color.lerp(new THREE.Color("#f8fafc"), 0.22);
    cloned.emissive = new THREE.Color("#0a0a0d");
    cloned.emissiveIntensity = 0.16;
    cloned.roughness = Math.min(cloned.roughness, 0.42);
    cloned.metalness = Math.max(cloned.metalness, 0.24);
  }

  return cloned;
}

function GLTFModel({ product }: { product: Product }) {
  const gltf = useGLTF(product.modelUrl) as unknown as { scene: THREE.Group; animations?: THREE.AnimationClip[] };
  const model = useMemo(() => cloneSkeleton(gltf.scene) as THREE.Group, [gltf.scene]);
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const scaleRef = useRef(0);

  useLayoutEffect(() => {
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    model.scale.setScalar(1);

    const box = new THREE.Box3().setFromObject(model);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const scale = product.targetSize / (Math.max(size.x, size.y, size.z) || 1);
    model.scale.setScalar(scale);
    model.position.copy(center).multiplyScalar(-scale);

    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        child.material = Array.isArray(child.material)
          ? child.material.map((material) => tuneMaterial(material, product.variant))
          : tuneMaterial(child.material, product.variant);
      }
    });
  }, [model, product.targetSize, product.variant]);

  useEffect(() => {
    if (!gltf.animations?.length) {
      mixerRef.current = null;
      return;
    }

    const mixer = new THREE.AnimationMixer(model);
    gltf.animations.forEach((clip) => mixer.clipAction(clip).reset().fadeIn(0.3).play());
    mixerRef.current = mixer;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      mixerRef.current = null;
    };
  }, [gltf.animations, model]);

  useFrame((state, delta) => {
    const elapsed = state.clock.getElapsedTime();
    const pointerX = THREE.MathUtils.clamp(state.pointer.x, -1, 1);
    const pointerY = THREE.MathUtils.clamp(state.pointer.y, -1, 1);
    mixerRef.current?.update(delta);

    if (!groupRef.current) return;

    scaleRef.current = THREE.MathUtils.damp(scaleRef.current, 1, 3.5, delta);
    groupRef.current.scale.setScalar(scaleRef.current);

    const targetRotX = pointerY * 0.1;
    const targetRotY = pointerX * 0.2;

    if (product.variant === "bag") {
      groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, Math.sin(elapsed * 1.1) * 0.09 + targetRotX, 2, delta);
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, elapsed * 0.42 + targetRotY, 2, delta);
      groupRef.current.rotation.z = Math.sin(elapsed * 1.8) * 0.035;
      groupRef.current.position.y = Math.sin(elapsed * 1.7) * 0.08;
    } else if (product.variant === "shoe") {
      groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, Math.sin(elapsed * 0.95) * 0.08 + targetRotX, 2, delta);
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, elapsed * 0.5 + targetRotY, 2, delta);
      groupRef.current.rotation.z = -0.08 + Math.sin(elapsed * 1.35) * 0.035;
      groupRef.current.position.y = Math.sin(elapsed * 1.45) * 0.07;
    } else {
      groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, targetRotX, 2, delta);
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, Math.sin(elapsed * 0.45) * 0.22 + targetRotY, 2, delta);
      groupRef.current.rotation.z = Math.sin(elapsed * 1.4) * 0.02;
      groupRef.current.position.y = Math.sin(elapsed * 1.25) * 0.05;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={model} />
    </group>
  );
}

function ProductStage({
  product,
  controls = false,
  className = "",
  isThumbnail = false,
}: {
  product: Product;
  controls?: boolean;
  className?: string;
  isThumbnail?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className={`relative flex items-center justify-center ${className}`} />;
  }

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <Canvas
        camera={{ position: [0, 0, 3.2], fov: 40 }}
        shadows={!isThumbnail}
        dpr={isThumbnail ? 1 : [1, 1.5]}
        gl={{ alpha: true, antialias: !isThumbnail, powerPreference: "high-performance" }}
        style={{ background: "transparent", pointerEvents: isThumbnail ? "none" : "auto" }}
      >
        <ambientLight intensity={isThumbnail ? 0.8 : 0.7} />
        {!isThumbnail && (
          <>
            <spotLight position={[4, 5, 4]} angle={0.48} penumbra={0.65} intensity={2.4} color={product.accent} castShadow />
            <pointLight position={[-4, -2, 4]} intensity={1.2} color="#ffffff" />
          </>
        )}
        {isThumbnail && (
          <directionalLight position={[2, 3, 2]} intensity={1.5} color={product.accent} />
        )}
        <Environment preset="city" />
        <CanvasErrorBoundary fallback={<FallbackModel variant={product.variant} />}>
          <Suspense fallback={null}>
            <GLTFModel product={product} />
          </Suspense>
        </CanvasErrorBoundary>
        {!isThumbnail && (
          <ContactShadows position={[0, -1.18, 0]} opacity={0.5} scale={5} blur={2.5} far={2.5} color="#000000" />
        )}
        {controls && <OrbitControls enablePan={false} target={[0, 0, 0]} minDistance={1.55} maxDistance={4.8} enableZoom={true} autoRotate autoRotateSpeed={0.5} />}
      </Canvas>
    </div>
  );
}

function CartThumbnail({ product }: { product: Product }) {
  return (
    <div className="relative grid h-24 place-items-center overflow-hidden rounded-[0.35rem] border border-white/8 bg-white/[0.035]">
      <div
        className="absolute inset-4 opacity-25 blur-2xl"
        style={{ backgroundColor: product.accent }}
      />
      <div
        className="relative grid h-14 w-14 place-items-center rounded-full border text-xs font-black uppercase tracking-[0.16em]"
        style={{ borderColor: product.accent, color: product.accent }}
      >
        {product.id === "avatar" ? "AV" : product.id === "bag" ? "BG" : "SH"}
      </div>
    </div>
  );
}

function sectionIndex(section: SectionId) {
  return SECTION_IDS.indexOf(section);
}

function sectionDirection(next: SectionId, current: SectionId) {
  return sectionIndex(next) > sectionIndex(current) ? 1 : -1;
}

const slideVariants = {
  enter: (direction: number) => ({
    y: direction > 0 ? "10%" : "-10%",
    opacity: 0,
    scale: 0.95,
  }),
  center: {
    y: "0%",
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    y: direction > 0 ? "-10%" : "10%",
    opacity: 0,
    scale: 1.05,
  }),
};

export default function NeoStudioExperience() {
  const [activeSection, setActiveSection] = useState<SectionId>("hero");
  const [selectedProductId, setSelectedProductId] = useState<ProductId>("shoe");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [direction, setDirection] = useState(1);
  const transitionLock = useRef(false);
  const touchStartY = useRef(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const selectedProduct = getProduct(selectedProductId);
  const cartTotal = cart.reduce((total, line) => total + getProduct(line.productId).price * line.quantity, 0);
  const cartCount = cart.reduce((total, line) => total + line.quantity, 0);

  const goToSection = useCallback((section: SectionId) => {
    if (section === activeSection || transitionLock.current) return;

    setDirection(sectionDirection(section, activeSection));
    transitionLock.current = true;
    setActiveSection(section);
    window.setTimeout(() => {
      transitionLock.current = false;
    }, 980);
  }, [activeSection]);

  const goByDelta = useCallback((delta: number) => {
    const current = sectionIndex(activeSection);
    const next = Math.min(Math.max(current + delta, 0), SECTION_IDS.length - 1);
    goToSection(SECTION_IDS[next]);
  }, [activeSection, goToSection]);

  useEffect(() => {
    if (!mounted) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (Math.abs(event.deltaY) < 18 || transitionLock.current) return;
      goByDelta(event.deltaY > 0 ? 1 : -1);
    };

    const handleKey = (event: KeyboardEvent) => {
      if (transitionLock.current) return;
      if (event.key === "ArrowDown" || event.key === "PageDown" || event.key === " ") {
        event.preventDefault();
        goByDelta(1);
      }
      if (event.key === "ArrowUp" || event.key === "PageUp") {
        event.preventDefault();
        goByDelta(-1);
      }
    };

    const handleTouchStart = (event: TouchEvent) => {
      touchStartY.current = event.touches[0]?.clientY ?? 0;
    };

    const handleTouchEnd = (event: TouchEvent) => {
      const endY = event.changedTouches[0]?.clientY ?? 0;
      const diff = touchStartY.current - endY;
      if (Math.abs(diff) < 46 || transitionLock.current) return;
      goByDelta(diff > 0 ? 1 : -1);
    };

    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKey);
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [goByDelta, mounted]);

  const openProduct = (productId: ProductId) => {
    setSelectedProductId(productId);
    goToSection("detail");
  };

  const addToCart = (productId: ProductId) => {
    setCart((current) => {
      const existing = current.find((line) => line.productId === productId);
      if (existing) {
        return current.map((line) => line.productId === productId ? { ...line, quantity: line.quantity + 1 } : line);
      }

      return [...current, { productId, quantity: 1 }];
    });
  };

  const changeQuantity = (productId: ProductId, delta: number) => {
    setCart((current) => current
      .map((line) => line.productId === productId ? { ...line, quantity: line.quantity + delta } : line)
      .filter((line) => line.quantity > 0));
  };

  const removeFromCart = (productId: ProductId) => {
    setCart((current) => current.filter((line) => line.productId !== productId));
  };



  return (
    <div className="h-screen w-full overflow-hidden bg-[#040404] text-white">
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-white/10 bg-[#040404]/88 px-4 py-4 backdrop-blur-xl md:px-10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <button onClick={() => goToSection("hero")} className="flex min-w-0 items-center gap-3">
            <Layers className="h-6 w-6 shrink-0 text-[#00ffcc]" />
            <span className="truncate text-base font-black uppercase tracking-[0.22em] md:text-xl">NEO.STUDIO</span>
          </button>

          <nav className="hidden items-center gap-6 lg:flex">
            {SECTION_IDS.map((section) => (
              <button
                key={section}
                onClick={() => goToSection(section)}
                className={`text-[11px] font-bold uppercase tracking-[0.22em] transition-colors ${
                  activeSection === section ? "text-[#00ffcc]" : "text-white/48 hover:text-white"
                }`}
              >
                {SECTION_LABELS[section]}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setSoundEnabled((value) => !value)}
              className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 transition hover:text-white"
              aria-label="Toggle sound"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={() => goToSection("cart")}
              className="flex h-10 items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-4 text-xs font-black uppercase tracking-[0.12em] transition hover:border-[#00ffcc] hover:text-[#00ffcc]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart ({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      <div className="fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-5 md:flex">
        {SECTION_IDS.map((section) => (
          <button
            key={section}
            onClick={() => goToSection(section)}
            className="group relative grid h-6 w-6 place-items-center"
            aria-label={`Go to ${SECTION_LABELS[section]}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full transition ${
              activeSection === section ? "scale-150 bg-[#00ffcc] shadow-[0_0_16px_#00ffcc]" : "bg-white/25 group-hover:bg-white"
            }`} />
            <span className="pointer-events-none absolute right-8 whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.2em] text-[#00ffcc] opacity-0 transition group-hover:opacity-100">
              {SECTION_LABELS[section]}
            </span>
          </button>
        ))}
      </div>

      <main className="relative h-full w-full bg-[#020202]">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,255,204,0.06),transparent_50%),linear-gradient(to_bottom,#020202,#0a0a0a)]" />
        <div className="absolute inset-0 z-0 opacity-[0.05] [background-image:linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] [background-size:64px_64px]" />
        <AnimatePresence custom={direction} initial={false}>
          {activeSection === "hero" && (
            <motion.section
              key="hero"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-10 flex h-full items-center justify-center overflow-hidden px-5 pt-24"
            >
              <div className="relative z-10 grid w-full max-w-7xl items-center gap-8 lg:grid-cols-[1fr_1.06fr]">
                <div className="order-2 text-center lg:order-1 lg:text-left">
                  <motion.p
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 }}
                    className="mb-4 text-xs font-black uppercase tracking-[0.36em] text-[#00ffcc]"
                  >
                    One scroll 3D shopping
                  </motion.p>
                  <motion.h1
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="text-5xl font-black uppercase leading-[0.88] tracking-normal md:text-8xl"
                  >
                    Future
                    <span className="block bg-gradient-to-r from-[#00ffcc] via-[#ff0077] to-white bg-clip-text text-transparent">
                      Wear
                    </span>
                  </motion.h1>
                  <p className="mx-auto mt-6 max-w-xl text-sm leading-7 text-white/58 lg:mx-0">
                    Three real GLB products, animated slide transitions, product detail controls, and an active cart in one focused storefront.
                  </p>
                  <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                    <button
                      onClick={() => goToSection("collection")}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-7 py-4 text-xs font-black uppercase tracking-[0.16em] text-black transition hover:scale-[1.03]"
                    >
                      Shop collection <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openProduct("shoe")}
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-7 py-4 text-xs font-black uppercase tracking-[0.16em] text-white transition hover:border-[#ff0077]"
                    >
                      View shoe <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.2, duration: 1, ease: [0.16, 1, 0.3, 1] }}
                  className="order-1 mx-auto h-[42vh] min-h-[310px] w-full max-w-[620px] lg:order-2 lg:h-[68vh]"
                >
                  <ProductStage product={getProduct("avatar")} className="h-full w-full" />
                </motion.div>
              </div>

              <button
                onClick={() => goByDelta(1)}
                className="absolute bottom-6 right-6 z-20 hidden items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/45 transition hover:text-white md:flex"
              >
                Scroll down <ArrowDown className="h-4 w-4" />
              </button>
            </motion.section>
          )}

          {activeSection === "collection" && (
            <motion.section
              key="collection"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-10 flex h-full items-center overflow-hidden px-5 pt-24"
            >
              <div className="mx-auto w-full max-w-7xl">
                <div className="mb-7 text-center">
                  <p className="text-xs font-black uppercase tracking-[0.34em] text-[#00ffcc]">3D asset collection</p>
                  <h2 className="mt-3 text-3xl font-black uppercase tracking-normal md:text-6xl">Choose a product</h2>
                </div>

                <div className="grid gap-5 md:grid-cols-2 max-w-4xl mx-auto">
                  {PRODUCTS.filter(p => p.id !== "avatar").map((product, index) => (
                    <motion.article
                      key={product.id}
                      initial={{ opacity: 0, y: 40 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.08 }}
                      className="group overflow-hidden rounded-[0.5rem] border border-white/10 bg-white/[0.025] p-4 transition hover:-translate-y-1 hover:border-white/24"
                    >
                      <button onClick={() => openProduct(product.id)} className="block w-full text-left">
                        <ProductStage product={product} className="h-[230px] w-full" isThumbnail />
                        <div className="mt-5 flex items-start justify-between gap-4">
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-[0.24em]" style={{ color: product.accent }}>
                              {product.label}
                            </p>
                            <h3 className="mt-2 text-2xl font-black tracking-normal">{product.name}</h3>
                          </div>
                          <span className="font-mono text-sm font-black text-[#ff0077]">{formatPrice(product.price)}</span>
                        </div>
                        <p className="mt-3 min-h-12 text-sm leading-6 text-white/55">{product.description}</p>
                      </button>

                      <div className="mt-5 grid grid-cols-[1fr_auto] gap-3">
                        <button
                          onClick={() => openProduct(product.id)}
                          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-3 text-xs font-black uppercase tracking-[0.14em] transition group-hover:border-[#00ffcc]"
                        >
                          Inspect <ChevronRight className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => addToCart(product.id)}
                          className="grid h-11 w-11 place-items-center rounded-full bg-white text-black transition hover:scale-105"
                          aria-label={`Add ${product.name} to cart`}
                        >
                          <ShoppingBag className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.article>
                  ))}
                </div>
              </div>
            </motion.section>
          )}

          {activeSection === "detail" && (
            <motion.section
              key="detail"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-10 flex h-full items-center overflow-hidden px-5 pt-24"
            >
              <div className="mx-auto grid w-full max-w-7xl items-center gap-8 lg:grid-cols-[1.25fr_0.75fr]">
                <div className="h-[48vh] min-h-[320px] lg:h-[68vh]">
                  <ProductStage product={selectedProduct} controls className="h-full w-full" />
                </div>

                <div>
                  <button
                    onClick={() => goToSection("collection")}
                    className="mb-6 inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-white/45 transition hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" /> Back to collection
                  </button>
                  <p className="text-xs font-black uppercase tracking-[0.34em]" style={{ color: selectedProduct.accent }}>
                    {selectedProduct.label}
                  </p>
                  <h2 className="mt-3 text-4xl font-black uppercase leading-none tracking-normal md:text-6xl">{selectedProduct.name}</h2>
                  <div className="mt-5 font-mono text-3xl font-black text-[#ff0077]">{formatPrice(selectedProduct.price)}</div>
                  <p className="mt-6 text-sm leading-7 text-white/58">{selectedProduct.description}</p>

                  <div className="mt-7 grid gap-3">
                    {selectedProduct.specs.map((spec) => (
                      <div key={spec} className="flex items-center justify-between border-b border-white/8 pb-3 text-sm">
                        <span className="text-white/45">Spec</span>
                        <span className="font-bold text-white">{spec}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                    <button
                      onClick={() => addToCart(selectedProduct.id)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-7 py-4 text-xs font-black uppercase tracking-[0.16em] text-black transition hover:scale-[1.03]"
                    >
                      <ShoppingBag className="h-4 w-4" /> Add to cart
                    </button>
                    <button
                      onClick={() => {
                        addToCart(selectedProduct.id);
                        goToSection("cart");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[#00ffcc]/40 bg-[#00ffcc]/10 px-7 py-4 text-xs font-black uppercase tracking-[0.16em] text-[#00ffcc] transition hover:border-[#00ffcc]"
                    >
                      Buy flow <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {activeSection === "cart" && (
            <motion.section
              key="cart"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-10 flex h-full items-center overflow-hidden px-5 pt-24"
            >
              <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[1fr_360px]">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.34em] text-[#00ffcc]">Active cart</p>
                  <h2 className="mt-3 text-4xl font-black uppercase tracking-normal md:text-6xl">Your bag</h2>

                  <div className="mt-8 space-y-4">
                    {cart.length === 0 ? (
                      <div className="rounded-[0.5rem] border border-white/10 bg-white/[0.025] p-8">
                        <p className="text-lg font-black">Cart is empty.</p>
                        <p className="mt-2 text-sm text-white/50">Open the collection and add a 3D product.</p>
                        <button
                          onClick={() => goToSection("collection")}
                          className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-xs font-black uppercase tracking-[0.14em] text-black"
                        >
                          Go shopping <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    ) : cart.map((line) => {
                      const product = getProduct(line.productId);
                      return (
                        <div key={line.productId} className="grid grid-cols-[96px_1fr] gap-4 rounded-[0.5rem] border border-white/10 bg-white/[0.025] p-4">
                          <CartThumbnail product={product} />
                          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                            <div>
                              <p className="text-[10px] font-black uppercase tracking-[0.22em]" style={{ color: product.accent }}>{product.label}</p>
                              <h3 className="mt-1 text-xl font-black">{product.name}</h3>
                              <p className="mt-1 font-mono text-sm text-[#ff0077]">{formatPrice(product.price)}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button onClick={() => changeQuantity(product.id, -1)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04]">
                                <Minus className="h-4 w-4" />
                              </button>
                              <span className="grid h-10 w-10 place-items-center font-mono font-black">{line.quantity}</span>
                              <button onClick={() => changeQuantity(product.id, 1)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04]">
                                <Plus className="h-4 w-4" />
                              </button>
                              <button onClick={() => removeFromCart(product.id)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-[#ff6b9d]">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <aside className="rounded-[0.5rem] border border-white/10 bg-white/[0.035] p-6">
                  <p className="text-xs font-black uppercase tracking-[0.24em] text-white/45">Order summary</p>
                  <div className="mt-6 space-y-4 text-sm">
                    <div className="flex justify-between border-b border-white/8 pb-3">
                      <span className="text-white/52">Items</span>
                      <span className="font-mono font-black">{cartCount}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/8 pb-3">
                      <span className="text-white/52">Subtotal</span>
                      <span className="font-mono font-black">{formatPrice(cartTotal)}</span>
                    </div>
                    <div className="flex justify-between text-lg">
                      <span className="font-black">Total</span>
                      <span className="font-mono font-black text-[#00ffcc]">{formatPrice(cartTotal)}</span>
                    </div>
                  </div>
                  <button
                    disabled={cart.length === 0}
                    className="mt-8 w-full rounded-full bg-white px-7 py-4 text-xs font-black uppercase tracking-[0.16em] text-black transition enabled:hover:scale-[1.03] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Checkout ready
                  </button>
                </aside>
              </div>
            </motion.section>
          )}

          {activeSection === "lookbook" && (
            <motion.section
              key="lookbook"
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 z-10 flex h-full items-center overflow-hidden px-5 pt-24"
            >
              <div className="mx-auto grid w-full max-w-7xl items-center gap-8 lg:grid-cols-[0.8fr_1.2fr]">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.34em] text-[#ff0077]">System check</p>
                  <h2 className="mt-3 text-4xl font-black uppercase leading-none tracking-normal md:text-6xl">3D stack is live</h2>
                  <p className="mt-6 text-sm leading-7 text-white/58">
                    The storefront uses real GLB assets from the public models folder, cloned scenes for each canvas, one-scroll slide navigation, animated transitions, product inspection, and a functional cart state.
                  </p>
                  <div className="mt-8 grid gap-3">
                    {PRODUCTS.filter(p => p.id !== "avatar").map((product) => (
                      <button
                        key={product.id}
                        onClick={() => openProduct(product.id)}
                        className="flex items-center justify-between rounded-[0.4rem] border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:border-white/25"
                      >
                        <span className="font-black">{product.name}</span>
                        <span className="font-mono text-sm" style={{ color: product.accent }}>{product.modelUrl.split("/").pop()}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2 max-w-4xl mx-auto">
                  {PRODUCTS.filter(p => p.id !== "avatar").map((product) => (
                    <ProductStage key={product.id} product={product} className="h-[340px]" isThumbnail />
                  ))}
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

try {
  useGLTF.preload(MODEL_URLS.avatar);
  useGLTF.preload(MODEL_URLS.bag);
  useGLTF.preload(MODEL_URLS.shoe);
} catch (error) {
  console.warn("3D preload skipped during setup.", error);
}
