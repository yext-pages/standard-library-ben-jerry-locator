import { FieldLabel, setDeep } from "@puckeditor/core";
import { type MultiSelectorValue } from "@yext/visual-editor/section-library-support";
import { YextAutoField } from "@yext/visual-editor/section-library-support";
import { TranslatableString } from "@yext/visual-editor/section-library-support";
import { msg, pt } from "@yext/visual-editor/section-library-support";
import { TranslatableAssetImage } from "@yext/visual-editor/section-library-support";
import {
  backgroundColors,
  ThemeColor,
} from "@yext/visual-editor/section-library-support";
import {
  DEFAULT_ENTITY_TYPE,
  useTemplateMetadata,
  getEntityTypeLabel,
  getPreferredDistanceUnit,
  getLocatorEntityTypeSourceMap,
  isLocatorEntityType,
  LocatorEntityType,
} from "@yext/visual-editor/section-library-support";
import {
  inferFieldZodSchema,
  toPuckFields,
  type YextCustomFieldRenderProps,
  YextComponentConfig,
  YextFields,
} from "@yext/visual-editor/section-library-support";
import { z } from "zod";
import { getFacetFieldOptions, KEYWORDS_FIELD } from "./Filters";
import {
  DEFAULT_LOCATOR_RESULT_CARD_PROPS,
  DistanceDisplayOption,
  LocatorResultCardProps,
  locatorEntityTypeSchema,
  DisplayFieldSelector,
} from "./LocatorResultCard";
import { ResultCardPropsField } from "./Results";
import { LocatorWrapper } from "./LocatorWrapper";
import {
  BROWSER_LANGUAGE,
  KILOMETER,
  MILE,
  type DefaultDistanceUnit,
} from "./distanceUnits.ts";
import {
  DEFAULT_LOCATION_STYLE,
  DEFAULT_MAKI_ICON_NAME,
  DEFAULT_PIN_ICON_WIDTH,
  DEFAULT_RADIUS,
  LOCATOR_PIN_ICON_FIELD,
  MAX_PIN_ICON_WIDTH,
  MAX_PIN_SIZE_MULTIPLIER,
  makiIconOptions,
} from "./Map";
import { ImageStylingFields } from "../contentBlocks/image/styling.ts";
import {
  locatorFacetFieldsSchema,
  locatorResultCardSchema,
} from "./locatorZodSchemas.ts";
const locatorPinIconFields = {
  type: {
    generation: { required: true },
    type: "basicSelector",
    label: msg("fields.pinIcon", "Pin Icon"),
    options: [
      { label: msg("fields.options.none", "None"), value: "none" },
      { label: msg("fields.options.icon", "Icon"), value: "icon" },
      {
        label: msg("fields.options.customImage", "Custom image"),
        value: "customImage",
      },
    ],
  },
  iconName: {
    type: "basicSelector",
    label: msg("fields.icon", "Icon"),
    options: makiIconOptions,
  },
  image: LOCATOR_PIN_ICON_FIELD,
  width: {
    type: "number",
    min: 1,
    max: MAX_PIN_ICON_WIDTH,
  },
  aspectRatio: ImageStylingFields.aspectRatio,
  sizeMultiplier: {
    type: "number",
    min: 0.5,
    max: MAX_PIN_SIZE_MULTIPLIER,
    step: 0.1,
  },
} satisfies YextFields<LocatorPinIcon>;

const variantPinColorField = {
  generation: { required: false },
  type: "basicSelector",
  label: msg("fields.pinColor", "Pin Color"),
  options: "BACKGROUND_COLOR",
} as const;

const locatorPinIconSchema = inferFieldZodSchema({
  type: "object",
  objectFields: locatorPinIconFields,
});

const makeRenderPinIconField =
  (showSizeControls: boolean) =>
  ({ value, onChange }: YextCustomFieldRenderProps<LocatorPinIcon>) => {
    const selectedType = value?.type ?? "none";
    return (
      <div className="flex flex-col gap-3">
        <YextAutoField
          field={locatorPinIconFields.type}
          value={selectedType}
          onChange={(type) =>
            onChange({
              ...value,
              type,
              iconName:
                type === "icon"
                  ? (value?.iconName ?? DEFAULT_MAKI_ICON_NAME)
                  : undefined,
            })
          }
        />
        {selectedType === "icon" && (
          <YextAutoField
            field={locatorPinIconFields.iconName}
            value={value?.iconName}
            onChange={(iconName) =>
              onChange({ ...value, type: "icon", iconName })
            }
          />
        )}
        {selectedType === "customImage" && (
          <>
            <YextAutoField
              field={locatorPinIconFields.image}
              value={value?.image}
              onChange={(image) =>
                onChange({ ...value, type: "customImage", image })
              }
            />
            {showSizeControls && (
              <>
                <FieldLabel label={pt("fields.options.width", "Width")}>
                  <YextAutoField
                    field={locatorPinIconFields.width}
                    value={value?.width ?? DEFAULT_PIN_ICON_WIDTH}
                    onChange={(width) =>
                      onChange({
                        ...value,
                        type: "customImage",
                        width,
                      })
                    }
                  />
                </FieldLabel>
                <YextAutoField
                  field={locatorPinIconFields.aspectRatio}
                  value={value?.aspectRatio}
                  onChange={(aspectRatio) =>
                    onChange({
                      ...value,
                      type: "customImage",
                      aspectRatio,
                    })
                  }
                />
              </>
            )}
          </>
        )}
        {!showSizeControls && selectedType === "customImage" && (
          <FieldLabel
            label={pt(
              "fields.pinSizeMultiplier",
              "Pin Size (1 = default, 2 = twice as big)"
            )}
          >
            <YextAutoField
              field={locatorPinIconFields.sizeMultiplier}
              value={value?.sizeMultiplier ?? 1}
              onChange={(sizeMultiplier) =>
                onChange({ ...value, type: "customImage", sizeMultiplier })
              }
            />
          </FieldLabel>
        )}
        {!showSizeControls && selectedType !== "customImage" && (
          <YextAutoField
            field={variantPinColorField}
            value={value?.pinColor}
            onChange={(pinColor) => onChange({ ...value, pinColor })}
          />
        )}
      </div>
    );
  };

const renderPinIconField = makeRenderPinIconField(true);
// Variant images are rendered as the whole pin at the standard pin size.
const renderVariantPinIconField = makeRenderPinIconField(false);

const DEFAULT_TITLE = "Find a Location";
const DEFAULT_DISTANCE_DISPLAY = "distanceFromUser";

export interface LocatorPinIcon {
  /**
   * Pin color. Only used by pin variants, where it is edited alongside the icon so it can be
   * hidden for custom images (which replace the whole pin).
   */
  pinColor?: ThemeColor;
  type: "none" | "icon" | "customImage";
  /**
   * Pin variants only: scales a custom image pin. 1 is the default pin size, 2 is twice as big.
   * @defaultValue 1
   */
  sizeMultiplier?: number;
  /** Defaults to the first available Maki icon when type is 'icon'. */
  iconName?: string;
  /** Image rendered within the pin when type is 'customImage'. */
  image?: TranslatableAssetImage;
  /**
   * Width of the custom image rendered within the pin.
   * @defaultValue 14
   * */
  width?: number;
  /** Aspect ratio of the custom image rendered within the pin. */
  aspectRatio?: number;
}

export interface LocatorProps {
  /**
   * Search the visible map area 500 ms after the user stops a pan or zoom.
   * If enabled, hide the Search This Area button.
   * @defaultValue false
   */
  autoSearchOnMapMove?: boolean;

  /**
   * The visual theme for the map tiles, chosen from a predefined list of Mapbox styles.
   * @defaultValue 'mapbox://styles/mapbox/streets-v12'
   */
  mapStyle?: string;

  /**
   * Props to customize the locator map pin styles.
   * Controls map pin appearance depending on the result's entity type.
   * The number of entries is locked to the locator entity types for the page set.
   */
  locationStyles: Array<{
    /** The entity type this style applies to. */
    entityType: LocatorEntityType;
    /** Whether to render an icon in the pin. */
    pinIcon?: LocatorPinIcon;
    /** The color applied to the pin. */
    pinColor?: ThemeColor;
    /**
     * Entity field (e.g. a custom "Location Type" field) whose value selects a pin variant.
     * Results whose value matches no variant use the default pin style above.
     */
    variantField?: string;
    /** Pin styles per value of `variantField`. */
    variants?: Array<{
      /**
       * The field value(s) this variant applies to (case and accent insensitive). Search returns
       * the value in the page locale, so list one value per locale separated by commas,
       * e.g. "Scoop Shop, Heladerías".
       */
      value: string;
      pinIcon?: LocatorPinIcon;
      pinColor?: ThemeColor;
    }>;
  }>;

  /**
   * Configuration for the filters available in the locator search experience.
   */
  filters: {
    /**
     * If 'true', displays a button to filter for locations that are currently open.
     * @defaultValue false
     */
    openNowButton: boolean;
    /**
     * If 'true', displays several distance options to filter searches to only locations within
     * a certain radius.
     * @defaultValue false
     */
    showDistanceOptions: boolean;
    /**
     * If 'true', displays a Location Type filter (checkboxes for each `c_locationType` option).
     * @defaultValue false
     */
    locationTypeFilter?: boolean;
    /** Accent color for filter button and icons. */
    accentColor?: ThemeColor;
    /** Which fields are facetable in the search experience. */
    facetFields?: MultiSelectorValue<string>;
    /** The optional display name for the Keywords facet. */
    keywordsDisplayName?: TranslatableString;
    /**
     * Locales (comma separated, e.g. "fr, es") on which all filters are hidden: Open Now,
     * distance, location type and dynamic filters.
     */
    hideFiltersLocales?: string;
  };

  /**
   * The default radius for nearby-location searches. Leave unset to use Search's
   * suggested radius, or 25 in the locale's preferred unit for coordinate searches.
   * Visitor-selected distances and explicit map/URL search areas take precedence.
   * Geographic boundary filters are unaffected.
   */
  defaultSearchRadius?: {
    /** A positive radius. Zero or a blank value uses the automatic radius. */
    value?: number;
    unit: "mile" | "kilometer";
  };

  /** The zoom for the initial results. Later searches auto-fit to their pins. */
  mapStartingZoom?: number;

  /**
   * The starting location for the map.
   */
  mapStartingLocation?: {
    latitude: string;
    longitude: string;
  };
  /**
   * Configuration for the locator page heading.
   * Allows customizing the title text and its color.
   */
  pageHeading?: {
    /** The title displayed at the top of the locator page. */
    title: TranslatableString;
    /**
     * The color applied to the locator page title.
     * @defaultValue inherited from theme
     */
    color?: ThemeColor;
  };
  /**
   * Props to customize the locator result card component.
   * Controls which fields are displayed and their styling depending on the result's entity type.
   * The number of entries is locked to the locator entity types for the page set.
   */
  resultCard: Array<{
    /** Props to customize the locator result card component. */
    props: LocatorResultCardProps;
  }>;
  /** Whether visitors can switch the locator between miles and kilometers. */
  showDistanceUnitToggle?: boolean;
  /** Unit used before a visitor selects one. Defaults to the page language. */
  defaultDistanceUnit?: DefaultDistanceUnit;
  /** Controls which distance value to display on each locator result card. */
  distanceDisplay?: DistanceDisplayOption;
}

const locatorFields: YextFields<LocatorProps> = {
  mapStyle: {
    type: "basicSelector",
    label: msg("fields.mapStyle", "Map Style"),
    options: [
      {
        label: msg("fields.options.default", "Default"),
        value: "mapbox://styles/mapbox/streets-v12",
      },
      {
        label: msg("fields.options.satellite", "Satellite"),
        value: "mapbox://styles/mapbox/satellite-streets-v12",
      },
      {
        label: msg("fields.options.light", "Light"),
        value: "mapbox://styles/mapbox/light-v11",
      },
      {
        label: msg("fields.options.dark", "Dark"),
        value: "mapbox://styles/mapbox/dark-v11",
      },
      {
        label: msg("fields.options.navigationDay", "Navigation (Day)"),
        value: "mapbox://styles/mapbox/navigation-day-v1",
      },
      {
        label: msg("fields.options.navigationNight", "Navigation (Night)"),
        value: "mapbox://styles/mapbox/navigation-night-v1",
      },
    ],
  },
  locationStyles: {
    generation: {
      instructions:
        "One pin style per active locator entity type; membership is managed by the page set.",
    },
    type: "array",
    label: msg("fields.pinStyles", "Location styles"),
    getItemSummary: (item: LocatorProps["locationStyles"][number]) =>
      getEntityTypeLabel(item.entityType),
    arrayFields: {
      entityType: {
        generation: { schema: locatorEntityTypeSchema },
        label: msg("fields.entityType", "Entity Type"),
        type: "text",
        visible: false,
      },
      pinIcon: {
        generation: { schema: locatorPinIconSchema },
        type: "custom",
        render: renderPinIconField,
      },
      pinColor: {
        generation: { required: false },
        type: "basicSelector",
        label: msg("fields.pinColor", "Pin Color"),
        options: "BACKGROUND_COLOR",
      },
      variantField: {
        generation: { schema: z.string().optional() },
        ...DisplayFieldSelector(),
        label: msg("fields.pinVariantField", "Pin Variant Field"),
      },
      variants: {
        generation: { required: false },
        type: "array",
        label: msg("fields.pinVariants", "Pin Variants"),
        getItemSummary: (
          item: NonNullable<
            LocatorProps["locationStyles"][number]["variants"]
          >[number]
        ) => item.value || "Variant",
        arrayFields: {
          value: {
            type: "text",
            label: msg(
              "fields.pinVariantValue",
              "Field Value(s) (comma separated, one per locale)"
            ),
          },
          pinIcon: {
            generation: { schema: locatorPinIconSchema },
            type: "custom",
            render: renderVariantPinIconField,
          },
        },
        defaultItemProps: {
          value: "",
          pinIcon: {
            type: "none",
            pinColor: backgroundColors.background6.value,
          },
        },
      },
    },
    defaultItemProps: {
      entityType: DEFAULT_ENTITY_TYPE,
      pinIcon: { type: "none" },
      pinColor: backgroundColors.background6.value,
    },
  },
  filters: {
    label: msg("fields.filters", "Filters"),
    type: "object",
    objectFields: {
      openNowButton: {
        label: msg("fields.options.includeOpenNow", "Include Open Now Button"),
        type: "radio",
        options: [
          { label: msg("fields.options.yes", "Yes"), value: true },
          { label: msg("fields.options.no", "No"), value: false },
        ],
      },
      showDistanceOptions: {
        label: msg(
          "fields.options.showDistanceOptions",
          "Include Distance Options"
        ),
        type: "radio",
        options: [
          { label: msg("fields.options.yes", "Yes"), value: true },
          { label: msg("fields.options.no", "No"), value: false },
        ],
      },
      locationTypeFilter: {
        generation: { required: false },
        label: msg(
          "fields.options.includeLocationTypeFilter",
          "Include Location Type Filter"
        ),
        type: "radio",
        options: [
          { label: msg("fields.options.yes", "Yes"), value: true },
          { label: msg("fields.options.no", "No"), value: false },
        ],
      },
      accentColor: {
        type: "basicSelector",
        label: msg("fields.accentColor", "Accent Color"),
        options: "SITE_COLOR",
      },
      facetFields: {
        ...({
          type: "multiSelector",
          label: msg("fields.dynamicFilters", "Dynamic Filters"),
          dropdownLabel: msg("fields.field", "Field"),
          options: () => {
            const entityTypeSourceMap = getLocatorEntityTypeSourceMap();
            const entityTypes =
              Object.keys(entityTypeSourceMap).filter(isLocatorEntityType);
            // TODO: this hook is called from an options callback like the result card field
            // selectors; refactor both when options can access the template metadata directly.
            const templateMetadata = useTemplateMetadata();
            return getFacetFieldOptions(
              entityTypes,
              templateMetadata?.locatorDisplayFields
            );
          },
          placeholderOptionLabel: msg(
            "fields.options.selectAField",
            "Select a field"
          ),
        } as any),
        generation: { schema: locatorFacetFieldsSchema },
      }, // TODO(SUMO-8378): remove 'as any' when puck fixes objectFields typing
      hideFiltersLocales: {
        generation: { required: false },
        type: "text",
        label: msg(
          "fields.hideFiltersLocales",
          "Hide Filters on Locales (comma separated)"
        ),
      },
      keywordsDisplayName: {
        type: "translatableString",
        label: msg("fields.keywordsDisplayName", "Keywords Display Name"),
        showFieldSelector: false,
        visible: false,
      },
    },
  },
  defaultSearchRadius: {
    type: "optional",
    label: msg("fields.defaultSearchRadius", "Default Search Radius"),
    defaultCustomValue: ({ locale }) => ({
      value: DEFAULT_RADIUS,
      unit: getPreferredDistanceUnit(locale),
    }),
    field: {
      type: "object",
      objectFields: {
        value: {
          type: "number",
          label: msg("fields.radius", "Radius"),
          min: 0,
          step: 1,
        },
        unit: {
          type: "basicSelector",
          generation: { required: true },
          label: msg("fields.distanceUnit", "Distance Unit"),
          options: [
            { label: msg("mile", "mile", { count: 2 }), value: "mile" },
            {
              label: msg("kilometer", "kilometer", { count: 2 }),
              value: "kilometer",
            },
          ],
        },
      },
    },
  },
  mapStartingZoom: {
    type: "number",
    label: msg("fields.mapStartingZoom", "Map Starting Zoom"),
    min: 0,
    max: 22,
  },
  mapStartingLocation: {
    type: "object",
    label: msg("fields.options.mapStartingLocation", "Map Starting Location"),
    objectFields: {
      latitude: {
        generation: { required: true },
        label: msg("fields.latitude", "Latitude"),
        type: "text",
      },
      longitude: {
        generation: { required: true },
        label: msg("fields.longitude", "Longitude"),
        type: "text",
      },
    },
  },
  autoSearchOnMapMove: {
    type: "radio",
    label: msg(
      "fields.autoSearchOnMapMove",
      "Automatically Search on Map Movement"
    ),
    options: [
      { label: msg("fields.options.yes", "Yes"), value: true },
      { label: msg("fields.options.no", "No"), value: false },
    ],
  },
  pageHeading: {
    generation: { required: false },
    type: "object",
    label: msg("fields.pageHeading", "Page Heading"),
    objectFields: {
      title: {
        type: "translatableString",
        label: msg("fields.title", "Title"),
        filter: { types: ["type.string"] },
      },
      color: {
        type: "basicSelector",
        label: msg("fields.color", "Color"),
        options: "SITE_COLOR",
      },
    },
  },
  resultCard: {
    generation: {
      instructions:
        "One result-card configuration per active locator entity type, matching locationStyles.",
    },
    type: "array",
    label: msg("fields.resultCard", "Result Card"),
    getItemSummary: (item: LocatorProps["resultCard"][number]) =>
      getEntityTypeLabel(item.props.entityType),
    arrayFields: {
      props: {
        generation: { schema: locatorResultCardSchema },
        type: "custom",
        render: ({
          value,
          onChange,
        }: YextCustomFieldRenderProps<
          LocatorProps["resultCard"][number]["props"]
        >) => <ResultCardPropsField value={value} onChange={onChange} />,
      },
    },
    defaultItemProps: {
      props: DEFAULT_LOCATOR_RESULT_CARD_PROPS,
    },
  },
  // Keep saved distance display values working without exposing the old selector.
  distanceDisplay: {
    generation: { required: false },
    type: "basicSelector",
    label: msg("fields.distanceDisplay", "Distance Display"),
    visible: false,
    options: [
      {
        label: msg("fields.options.distanceFromUser", "Distance from User"),
        value: "distanceFromUser",
      },
      {
        label: msg("fields.options.distanceFromSearch", "Distance from Search"),
        value: "distanceFromSearch",
      },
      {
        label: msg("fields.options.bothDistances", "Both Distances"),
        value: "bothDistances",
      },
      {
        label: msg("fields.options.hidden", "Hidden"),
        value: "hidden",
      },
    ],
  },
  showDistanceUnitToggle: {
    generation: { required: false },
    type: "radio",
    label: msg("fields.showDistanceUnitToggle", "Show Distance Unit Toggle"),
    options: [
      { label: msg("fields.options.yes", "Yes"), value: true },
      { label: msg("fields.options.no", "No"), value: false },
    ],
  },
  defaultDistanceUnit: {
    generation: { required: false },
    type: "basicSelector",
    label: msg("fields.defaultDistanceUnit", "Default Distance Unit"),
    options: [
      { label: msg("fields.options.miles", "Miles (mi)"), value: MILE },
      {
        label: msg("fields.options.kilometers", "Kilometers (km)"),
        value: KILOMETER,
      },
      {
        label: msg("fields.options.browserLanguage", "Browser language"),
        value: BROWSER_LANGUAGE,
      },
    ],
  },
};

/**
 * Available on Locator templates.
 */
export const LocatorComponent: YextComponentConfig<LocatorProps> = {
  fields: locatorFields,
  /**
   * Locks array lengths for `locationStyles` and `resultCard` to the current
   * locator entity types so each entity type has exactly one entry.
   */
  resolveFields: (data, params) => {
    const entityDocument = params.metadata?.streamDocument;
    const entityTypeSourceMap = entityDocument
      ? getLocatorEntityTypeSourceMap(entityDocument)
      : { [DEFAULT_ENTITY_TYPE]: undefined };
    const entityTypes = Object.keys(
      entityTypeSourceMap
    ) as (keyof typeof entityTypeSourceMap)[];
    const entityTypeCount = entityTypes.length;

    let updatedFields: YextFields<LocatorProps> = { ...locatorFields };
    updatedFields = setDeep(
      updatedFields,
      "locationStyles.min",
      entityTypeCount
    );
    updatedFields = setDeep(
      updatedFields,
      "locationStyles.max",
      entityTypeCount
    );
    updatedFields = setDeep(updatedFields, "resultCard.min", entityTypeCount);
    updatedFields = setDeep(updatedFields, "resultCard.max", entityTypeCount);
    updatedFields = setDeep(
      updatedFields,
      "filters.objectFields.keywordsDisplayName.visible",
      data.props.filters?.facetFields?.selections.some(
        (selection) => selection.value === KEYWORDS_FIELD
      ) ?? false
    );

    return toPuckFields<LocatorProps>(updatedFields);
  },
  defaultProps: {
    autoSearchOnMapMove: false,
    locationStyles: [],
    resultCard: [],
    filters: {
      openNowButton: false,
      showDistanceOptions: false,
    },
    pageHeading: {
      title: { defaultValue: DEFAULT_TITLE },
    },
    distanceDisplay: DEFAULT_DISTANCE_DISPLAY,
    showDistanceUnitToggle: false,
    defaultDistanceUnit: BROWSER_LANGUAGE,
  },
  label: msg("components.locator", "Locator"),
  /**
   * Reconciles `props.locationStyles` and `props.resultCard` so
   * each list has exactly one entry per current locator entity type.
   * Missing or mismatched entries are rebuilt from existing
   * values and backfilled with defaults.
   */
  resolveData: (data, params) => {
    const entityDocument = params.metadata?.streamDocument;
    const entityTypeSourceMap = entityDocument
      ? getLocatorEntityTypeSourceMap(entityDocument)
      : { [DEFAULT_ENTITY_TYPE]: undefined };
    const entityTypes = Object.keys(
      entityTypeSourceMap
    ) as (keyof typeof entityTypeSourceMap)[];

    const previousLocationStyles = data.props.locationStyles ?? [];
    const previousResultCard = data.props.resultCard ?? [];
    const hasSameEntityTypes = (currentEntityTypes: string[]) =>
      currentEntityTypes.length === entityTypes.length &&
      entityTypes.every((entityType) =>
        currentEntityTypes.includes(entityType)
      );

    const locationStylesByEntityType = new globalThis.Map(
      previousLocationStyles
        .filter((item) => !!item.entityType)
        .map((item) => [item.entityType, item] as const)
    );
    const resultCardsByEntityType = new globalThis.Map(
      previousResultCard
        .filter((item) => !!item?.props?.entityType)
        .map((item) => [item.props.entityType, item] as const)
    );

    const previousLocationStyleEntityTypes = previousLocationStyles.map(
      (item) => item.entityType
    );
    const previousResultCardEntityTypes = previousResultCard.map(
      (item) => item.props?.entityType
    );

    const shouldReconcileLocationStyles =
      previousLocationStyles.length === 0 ||
      !hasSameEntityTypes(previousLocationStyleEntityTypes);
    const shouldReconcileResultCards =
      previousResultCard.length === 0 ||
      !hasSameEntityTypes(previousResultCardEntityTypes);

    if (shouldReconcileLocationStyles) {
      const newLocationStyles = entityTypes.map((entityType) => ({
        ...DEFAULT_LOCATION_STYLE,
        ...locationStylesByEntityType.get(entityType),
        entityType,
      }));
      data = setDeep(data, "props.locationStyles", newLocationStyles);
    }

    if (shouldReconcileResultCards) {
      const newResultCards = entityTypes.map((entityType) => {
        const existing = resultCardsByEntityType.get(entityType);
        return {
          props: {
            ...(existing?.props ?? DEFAULT_LOCATOR_RESULT_CARD_PROPS),
            entityType,
          },
        };
      });
      data = setDeep(data, "props.resultCard", newResultCards);
    }

    if (data.props.defaultDistanceUnit === undefined) {
      data = setDeep(data, "props.defaultDistanceUnit", BROWSER_LANGUAGE);
    }

    return data;
  },
  render: (props) => <LocatorWrapper {...props} />,
};
