import {
  Coordinate,
  MapboxMap,
  MapMarkerOptions,
  OnDragHandler,
  PinComponentProps,
} from "@yext/search-ui-react";
import { Result } from "@yext/search-headless-react";
import mapboxgl from "mapbox-gl";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { useTranslation } from "react-i18next";
import {
  backgroundColors,
  ThemeColor,
  StreamDocument,
  msg,
  useDocument,
  ImageField,
  isVisualEditorTestEnv,
} from "@yext/visual-editor/section-library-support";
import { Body } from "../atoms/body.tsx";
import { MapPinIcon } from "../MapPinIcon.tsx";
import { Location } from "./LocatorResultCard.tsx";

export const DEFAULT_MAP_CENTER: Coordinate = {
  latitude: 40.741611,
  longitude: -74.005371,
}; // New York City
export const DEFAULT_RADIUS = 25;
export const DEFAULT_PIN_ICON_WIDTH = 14;
export const DEFAULT_LOCATION_STYLE = {
  pinIcon: { type: "none" },
  pinColor: backgroundColors.background6.value,
};
export const MAX_PIN_ICON_WIDTH = 27;
export const MAX_PIN_SIZE_MULTIPLIER = 4;
const PIN_ICON_MAX_FILE_SIZE_BYTES = 128 * 1024;

export type PinStyle = {
  /** Render the custom image as the entire pin, without the default pin background. */
  imageAsPin?: boolean;
  /** Size multiplier for an `imageAsPin` image. 1 is the default pin size. */
  sizeMultiplier?: number;
  color?: ThemeColor;
  icon?: string;
  customImage?: {
    url: string;
    width?: number;
    aspectRatio?: number;
  };
};

export type LocationStyleConfig = Record<
  string,
  PinStyle & {
    /** Entity field (e.g. a custom location type field) used to pick a pin variant. */
    variantField?: string;
    /** Pin styles keyed by the normalized value of `variantField`. */
    variants?: Record<string, PinStyle>;
  }
>;

/**
 * Normalizes a pin variant value for matching: trimmed, lower case and without accents, so
 * "Heladerías" and "heladerias" match.
 */
export const normalizePinVariantValue = (
  value: unknown
): string | undefined => {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || first === null) return undefined;
  const normalized = String(first)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return normalized || undefined;
};

/**
 * A variant's Field Value can list several values separated by commas, pipes or new lines
 * (for example "Scoop Shop, Heladerías"), because Search returns the field value in the page
 * locale. Returns the normalized values.
 */
export const splitPinVariantValues = (value: unknown): string[] =>
  String(value ?? "")
    .split(/[,|\n]/)
    .map((part) => normalizePinVariantValue(part))
    .filter((part): part is string => !!part);

/**
 * Returns the pin style for a result. Uses the variant matching the entity's
 * variant field value when one is configured, otherwise the entity type style.
 */
export const resolvePinStyle = (
  entityStyle: LocationStyleConfig[string] | undefined,
  rawData: Record<string, any> | undefined
): PinStyle | undefined => {
  if (!entityStyle?.variantField || !entityStyle.variants) {
    return entityStyle;
  }
  let current: any = rawData;
  for (const key of entityStyle.variantField.split(".")) {
    current = current?.[key];
  }
  const variantValue = normalizePinVariantValue(current);
  const variant = variantValue ? entityStyle.variants[variantValue] : undefined;
  return variant ?? entityStyle;
};

export const LOCATOR_PIN_ICON_FIELD: ImageField = {
  type: "image",
  label: msg("fields.icon", "Icon"),
  hideAltTextField: true,
  maxFileSizeBytes: PIN_ICON_MAX_FILE_SIZE_BYTES,
};

export const getConfiguredMapCenterOrDefault = (mapStartingLocation?: {
  latitude: string;
  longitude: string;
}): Coordinate => {
  if (mapStartingLocation?.latitude && mapStartingLocation.longitude) {
    try {
      return parseMapStartingLocation(mapStartingLocation);
    } catch (e) {
      console.error(e);
    }
  }

  return DEFAULT_MAP_CENTER;
};

const makiIconModules = import.meta.glob(
  "../../../../../node_modules/@mapbox/maki/icons/*.svg",
  {
    eager: true,
    import: "default",
  }
) as Record<string, string>;

const makiIconEntries = Object.entries(makiIconModules).map(([path, icon]) => {
  const name = path.split("/").pop()?.replace(".svg", "") || path;
  return [name, icon] as const;
});

export const makiIconMap: Record<string, string> =
  Object.fromEntries(makiIconEntries);

const formatMakiIconLabel = (name: string) =>
  name.replace(/[-_]/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());

export const makiIconOptions = makiIconEntries.map(([name, icon]) => ({
  label: formatMakiIconLabel(name),
  value: name,
  icon,
}));

export const DEFAULT_MAKI_ICON_NAME = makiIconOptions[0]?.value;

export const LoadingMapPlaceholder = () => {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-center w-full h-full">
      <div className="border border-gray-300 rounded-lg p-6 bg-white shadow-md">
        <Body className="text-gray-700" variant="lg">
          {t("loadingMap", "Loading Map...")}
        </Body>
      </div>
    </div>
  );
};

const UnsupportedMapPlaceholder = () => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-center w-full h-full bg-gray-100">
      <Body className="text-gray-700 font-bold text-center p-6" variant="lg">
        {t(
          "mapRequiresWebGL",
          "The map is unavailable because WebGL is unavailable."
        )}
      </Body>
    </div>
  );
};

const LocatorTestMap = () => {
  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        background:
          "linear-gradient(135deg, #dcfce7 0%, #dbeafe 55%, #fde68a 100%)",
      }}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.2) 1px, transparent 1px)",
          backgroundPosition: "0 0, 0 0",
          backgroundSize: "48px 48px",
        }}
      />
    </div>
  );
};

interface MapProps {
  mapStyle?: string;
  mapStartingZoom?: number;
  preserveStartingView?: boolean;
  preserveMapView?: React.MutableRefObject<boolean>;
  centerCoords?: Coordinate;
  onDragHandler?: OnDragHandler;
  scrollToResult?: (result: Result<Location> | undefined) => void;
  markerOptionsOverride?: (selected: boolean) => MapMarkerOptions;
  locationStyleConfig?: LocationStyleConfig;
}

export const LocatorMap: React.FC<MapProps> = ({
  mapStyle,
  mapStartingZoom,
  preserveStartingView = true,
  preserveMapView,
  centerCoords,
  onDragHandler,
  scrollToResult,
  markerOptionsOverride,
  locationStyleConfig,
}) => {
  const entityDocument: StreamDocument = useDocument();

  const documentIsUndefined = typeof document === "undefined";
  const iframe = documentIsUndefined
    ? undefined
    : (document.getElementById("preview-frame") as HTMLIFrameElement);

  const locatorMapDiv = documentIsUndefined
    ? null
    : ((iframe?.contentDocument || document)?.getElementById(
        "locatorMapDiv"
      ) as HTMLDivElement | null);

  const mapPadding = React.useMemo(
    () => getMapboxMapPadding(locatorMapDiv),
    [locatorMapDiv]
  );
  const mapboxOptions = React.useMemo(
    () => ({
      center: centerCoords,
      ...(mapStartingZoom != null ? { zoom: mapStartingZoom } : {}),
      fitBoundsOptions: {
        padding: mapPadding,
        // Search UI forwards these native camera options to Mapbox's fitBounds.
        // Keep the initial results from replacing an explicitly configured view.
        ...(preserveStartingView && mapStartingZoom != null
          ? {
              zoom: mapStartingZoom,
              ...(centerCoords
                ? {
                    center: [centerCoords.longitude, centerCoords.latitude] as [
                      number,
                      number,
                    ],
                  }
                : {}),
              duration: 0,
            }
          : {}),
      },
      ...(mapStyle ? { style: mapStyle } : {}),
    }),
    [centerCoords, mapPadding, mapStyle, mapStartingZoom, preserveStartingView]
  );
  const markerRoots = React.useRef(new Map<HTMLElement, Root>());
  const restoreCamera = React.useRef<(() => void) | null>(null);

  /**
   * 1. Guard this map's camera before Search UI fits the new markers.
   * 2. Render each pin and remove its React root when its marker is removed.
   */
  const renderPin = React.useCallback(
    (
      pinProps: PinComponentProps<Location> & { container: HTMLElement }
    ): void => {
      if (!restoreCamera.current) {
        const nativeMap = pinProps.mapbox.getNativeInstance() as mapboxgl.Map;
        const fitBounds = nativeMap.fitBounds;
        const flyTo = nativeMap.flyTo;
        nativeMap.fitBounds = (
          ...args: Parameters<mapboxgl.Map["fitBounds"]>
        ): mapboxgl.Map =>
          preserveMapView?.current
            ? nativeMap
            : fitBounds.apply(nativeMap, args);
        nativeMap.flyTo = (
          ...args: Parameters<mapboxgl.Map["flyTo"]>
        ): mapboxgl.Map =>
          preserveMapView?.current ? nativeMap : flyTo.apply(nativeMap, args);

        const observer = new MutationObserver((): void => {
          for (const [container, root] of markerRoots.current) {
            if (!nativeMap.getContainer().contains(container)) {
              markerRoots.current.delete(container);
              queueMicrotask((): void => root.unmount());
            }
          }
        });
        observer.observe(nativeMap.getContainer(), {
          childList: true,
          subtree: true,
        });
        restoreCamera.current = (): void => {
          observer.disconnect();
          nativeMap.fitBounds = fitBounds;
          nativeMap.flyTo = flyTo;
        };
      }
      let root = markerRoots.current.get(pinProps.container);
      if (!root) {
        root = createRoot(pinProps.container);
        markerRoots.current.set(pinProps.container, root);
      }
      root.render(
        <LocatorMapPin
          {...pinProps}
          locationStyleConfig={locationStyleConfig}
        />
      );
    },
    [locationStyleConfig, preserveMapView]
  );
  React.useEffect(
    () => (): void => {
      restoreCamera.current?.();
      restoreCamera.current = null;
      for (const root of markerRoots.current.values()) {
        queueMicrotask((): void => root.unmount());
      }
      markerRoots.current.clear();
    },
    []
  );

  const [mapboxSupported, setMapboxSupported] = React.useState<
    boolean | undefined
  >(undefined);
  React.useEffect(() => {
    if (!isVisualEditorTestEnv()) {
      setMapboxSupported(
        (mapboxgl as unknown as { supported: () => boolean }).supported()
      );
    }
  }, []);

  if (isVisualEditorTestEnv()) {
    return <LocatorTestMap />;
  }

  if (mapboxSupported === undefined) return <LoadingMapPlaceholder />;
  if (!mapboxSupported) return <UnsupportedMapPlaceholder />;

  // During page generation we don't exist in a browser context
  //@ts-expect-error MapboxGL is not loaded in iframe content window
  if (iframe?.contentDocument && !iframe.contentWindow?.mapboxgl) {
    // We are in an iframe, and mapboxgl is not loaded in yet
    return <LoadingMapPlaceholder />;
  }

  let mapboxApiKey = entityDocument._env?.YEXT_MAPBOX_API_KEY;
  if (
    iframe?.contentDocument &&
    entityDocument._env?.YEXT_EDIT_LAYOUT_MODE_MAPBOX_API_KEY
  ) {
    // If we are in the layout editor, use the non-URL-restricted Mapbox API key
    mapboxApiKey = entityDocument._env.YEXT_EDIT_LAYOUT_MODE_MAPBOX_API_KEY;
  }

  return (
    <MapboxMap
      mapboxAccessToken={mapboxApiKey || ""}
      mapboxOptions={mapboxOptions}
      onDrag={onDragHandler}
      renderPin={renderPin}
      iframeWindow={iframe?.contentWindow ?? undefined}
      allowUpdates={!!iframe?.contentDocument}
      onPinClick={scrollToResult}
      markerOptionsOverride={markerOptionsOverride}
      excludeMapFromTabOrder={true}
    />
  );
};

type LocatorMapPinProps<T> = PinComponentProps<T> & {
  locationStyleConfig?: LocationStyleConfig;
};

const LocatorMapPin = <T,>({
  result,
  selected,
  locationStyleConfig,
}: LocatorMapPinProps<T>) => {
  const entityType = result.entityType;
  const entityLocationStyle = resolvePinStyle(
    entityType ? locationStyleConfig?.[entityType] : undefined,
    result.rawData as Record<string, any> | undefined
  );

  return (
    <MapPinIcon
      color={entityLocationStyle?.color}
      resultIndex={result.index}
      icon={entityLocationStyle?.customImage?.url ?? entityLocationStyle?.icon}
      iconWidth={
        entityLocationStyle?.customImage?.width ?? DEFAULT_PIN_ICON_WIDTH
      }
      disableContrastIcon={!!entityLocationStyle?.customImage}
      imageSizeMultiplier={entityLocationStyle?.sizeMultiplier}
      imageAsPin={
        !!entityLocationStyle?.imageAsPin && !!entityLocationStyle.customImage
      }
      aspectRatio={entityLocationStyle?.customImage?.aspectRatio}
      selected={selected}
    />
  );
};

export const getMapboxMapPadding = (divElement: HTMLDivElement | null) => {
  if (!divElement) {
    return 50;
  }

  const { width, height } = divElement.getBoundingClientRect();
  const mapVerticalPadding = Math.max(50, height * 0.2);
  const mapHorizontalPadding = Math.max(50, width * 0.2);
  return {
    top: mapVerticalPadding,
    bottom: mapVerticalPadding,
    left: mapHorizontalPadding,
    right: mapHorizontalPadding,
  };
};

export const parseMapStartingLocation = (mapStartingLocation: {
  latitude: string;
  longitude: string;
}): Coordinate => {
  const lat = parseFloat(mapStartingLocation.latitude);
  const lng = parseFloat(mapStartingLocation.longitude);

  const err: string[] = [];
  if (isNaN(lat) || lat < -90 || lat > 90) {
    err.push("Latitude must be a number between -90 and 90.");
  }
  if (isNaN(lng) || lng < -180 || lng > 180) {
    err.push("Longitude must be a number between -180 and 180.");
  }
  if (err.length) {
    throw new Error(err.join("\n"));
  }

  return {
    latitude: lat,
    longitude: lng,
  };
};

/** Checks whether a given lat and lng are valid coordinates */
export function areValidCoordinates(lat: number, lng: number): boolean {
  return (
    !isNaN(lat) &&
    !isNaN(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}
