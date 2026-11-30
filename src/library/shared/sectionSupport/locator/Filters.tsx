import {
  FieldValueFilter,
  FieldValueStaticFilter,
  Matcher,
  NearFilterValue,
  SelectableStaticFilter,
  useSearchState,
} from "@yext/search-headless-react";
import {
  AppliedFilters,
  Facets,
  NumericalFacet,
  StandardFacet,
} from "@yext/search-ui-react";
import * as Dialog from "@radix-ui/react-dialog";
import React from "react";
import {
  type MultiSelectorOption,
  msg,
  LocatorEntityType,
  type FieldTypeData,
  resolveComponentData,
  type TranslatableString,
} from "@yext/visual-editor/section-library-support";
import { useCollapse } from "react-collapsed";
import { useTranslation } from "react-i18next";
import { FaChevronUp, FaDotCircle, FaRegCircle, FaTimes } from "react-icons/fa";
import { Body } from "../atoms/body.tsx";
import type { DistanceUnit } from "./distanceUnits.ts";
import { translateDistanceUnit } from "./Results.tsx";

export const LOCATION_FIELD = "builtin.location";
export const COUNTRY_CODE_FIELD = "address.countryCode";
export const HOURS_FIELD = "builtin.hours";
export const KEYWORDS_FIELD = "keywords";
export const LOCATION_TYPE_FIELD = "c_locationType";

/**
 * Options of the `c_locationType` single-option field. `value` is what Search filters on,
 * which for this field is the option's display name (not its API textValue, e.g. SCOOP_SHOP);
 * `labelKey` is the page translation key used to show it to visitors.
 */
export const LOCATION_TYPE_OPTIONS = [
  {
    value: "Scoop Shop",
    labelKey: "locationTypeScoopShop",
    defaultLabel: "Scoop Shop",
  },
  {
    value: "Catering Hub",
    labelKey: "locationTypeCateringHub",
    defaultLabel: "Catering Hub",
  },
  {
    value: "Cinema",
    labelKey: "locationTypeCinema",
    defaultLabel: "Cinema",
  },
] as const;

interface FilterModalProps {
  showOpenNowOption: boolean; // whether to show the Open Now filter option
  isOpenNowSelected: boolean; // whether the Open Now filter is currently selected by the user
  showLocationTypeOption?: boolean; // whether to show the Location Type filter group
  selectedLocationTypes?: string[]; // currently selected `c_locationType` option values
  handleLocationTypeClick?: (value: string, selected: boolean) => void;
  showDistanceOptions: boolean; // whether to show the Distance filter option
  selectedDistanceOption: number | null;
  distanceUnit: DistanceUnit;
  handleOpenNowClick: (selected: boolean) => void;
  handleDistanceClick: (distance: number, distanceUnit: DistanceUnit) => void;
  handleClearFiltersClick: () => void;
  accentColorCssValue: string;
  keywordsDisplayName?: TranslatableString;
}

export const FilterModal = ({
  showOpenNowOption,
  isOpenNowSelected,
  showLocationTypeOption = false,
  selectedLocationTypes = [],
  handleLocationTypeClick,
  showDistanceOptions,
  selectedDistanceOption,
  distanceUnit,
  handleOpenNowClick,
  handleDistanceClick,
  handleClearFiltersClick,
  accentColorCssValue,
  keywordsDisplayName,
}: FilterModalProps) => {
  const { t, i18n } = useTranslation();
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const facets = useSearchState((state) => state.filters.facets);
  const facetOverrides = facets?.map((facet) => {
    const isNumericalFacet = facet.options.some(
      (option) =>
        option.matcher === Matcher.Between &&
        typeof option.value === "object" &&
        option.value !== null &&
        ("start" in option.value || "end" in option.value)
    );
    const FacetOverride = isNumericalFacet ? NumericalFacet : StandardFacet;
    const displayName =
      facet.fieldId === KEYWORDS_FIELD && keywordsDisplayName
        ? resolveComponentData(keywordsDisplayName, i18n.language) || undefined
        : undefined;

    return (
      <FacetOverride
        key={facet.fieldId}
        fieldId={facet.fieldId}
        label={displayName}
      />
    );
  });

  return (
    <Dialog.Content
      aria-describedby={undefined}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        closeButtonRef.current?.focus();
      }}
      onPointerDownOutside={(event) => event.preventDefault()}
      className="absolute md:top-4 -top-20 z-50 md:w-80 w-full flex flex-col bg-white md:left-full md:ml-2 rounded-md shadow-lg max-h-[calc(100%-2rem)]"
      style={
        {
          "--locator-filter-accent-color": accentColorCssValue,
        } as React.CSSProperties
      }
    >
      <div className="inline-flex justify-between items-center px-6 py-4 gap-4">
        <Dialog.Title asChild>
          <Body className="font-bold">
            {t("refineYourSearch", "Refine Your Search")}
          </Body>
        </Dialog.Title>
        <Dialog.Close asChild>
          <button
            ref={closeButtonRef}
            style={{ color: accentColorCssValue }}
            aria-label={t("close", "Close")}
          >
            <FaTimes />
          </button>
        </Dialog.Close>
      </div>
      <div className="px-6 border-b border-gray-300">
        <AppliedFilters
          hiddenFields={[LOCATION_FIELD, COUNTRY_CODE_FIELD]}
          customCssClasses={{
            removableFilter: "text-md font-normal",
            clearAllButton: "hidden",
          }}
        />
      </div>
      <div className="flex flex-col p-6 gap-6 overflow-y-auto">
        <div className="flex flex-col gap-8">
          {showOpenNowOption && (
            <OpenNowFilter
              isSelected={isOpenNowSelected}
              onChange={handleOpenNowClick}
            />
          )}
          {showLocationTypeOption && handleLocationTypeClick && (
            <LocationTypeFilter
              selectedValues={selectedLocationTypes}
              onChange={handleLocationTypeClick}
            />
          )}
          {showDistanceOptions && (
            <DistanceFilter
              onChange={handleDistanceClick}
              selectedDistanceOption={selectedDistanceOption}
              unit={distanceUnit}
              accentColorCssValue={accentColorCssValue}
            />
          )}
          <Facets
            customCssClasses={{
              divider: "bg-white",
              titleLabel: "font-bold text-md font-body-fontFamily",
              optionInput:
                "h-4 w-4 [accent-color:var(--locator-filter-accent-color)]",
              optionLabel: "text-md font-body-fontFamily font-body-fontWeight",
              option: "space-x-4 font-body-fontFamily",
            }}
          >
            {facetOverrides}
          </Facets>
        </div>
      </div>
      <div className="border-y border-gray-300 justify-center align-middle">
        <button
          className="w-full py-4 text-center font-bold font-body-fontFamily text-body-fontSize"
          style={{ color: accentColorCssValue }}
          onClick={handleClearFiltersClick}
        >
          {t("clearAll", "Clear All")}
        </button>
      </div>
    </Dialog.Content>
  );
};

interface OpenNowFilterProps {
  isSelected: boolean;
  onChange: (selected: boolean) => void;
}

const OpenNowFilter = ({ isSelected, onChange }: OpenNowFilterProps) => {
  const { t } = useTranslation();
  const { isExpanded, getToggleProps, getCollapseProps } = useCollapse({
    defaultExpanded: true,
  });
  const iconClassName = isExpanded
    ? "w-3 text-gray-400"
    : "w-3 text-gray-400 transform rotate-180";

  const openNowCheckBoxId = "openNowCheckBox";
  return (
    <div className="flex flex-col gap-4">
      <button
        className="w-full flex justify-between items-center font-bold font-body-fontFamily text-body-fontSize"
        {...getToggleProps()}
      >
        {t("hours", "Hours")}
        <FaChevronUp className={iconClassName} />
      </button>
      <div className="flex flex-row gap-1" {...getCollapseProps()}>
        <div className="inline-flex items-center gap-4">
          <input
            type="checkbox"
            id={openNowCheckBoxId}
            checked={isSelected}
            className={
              "w-4 h-4 form-checkbox cursor-pointer border border-gray-300" +
              " rounded-sm text-primary focus:ring-primary [accent-color:var(--locator-filter-accent-color)]"
            }
            onChange={() => onChange(!isSelected)}
          />
          <label htmlFor={openNowCheckBoxId}>
            <Body>{t("openNow", "Open Now")}</Body>
          </label>
        </div>
      </div>
    </div>
  );
};

interface LocationTypeFilterProps {
  selectedValues: string[];
  onChange: (value: string, selected: boolean) => void;
}

const LocationTypeFilter = ({
  selectedValues,
  onChange,
}: LocationTypeFilterProps) => {
  const { t } = useTranslation();
  const { isExpanded, getToggleProps, getCollapseProps } = useCollapse({
    defaultExpanded: true,
  });
  const iconClassName = isExpanded
    ? "w-3 text-gray-400"
    : "w-3 text-gray-400 transform rotate-180";

  return (
    <div className="flex flex-col gap-4">
      <button
        className="w-full flex justify-between items-center font-bold font-body-fontFamily text-body-fontSize"
        {...getToggleProps()}
      >
        {t("locationType", "Location Type")}
        <FaChevronUp className={iconClassName} />
      </button>
      <div className="flex flex-col gap-4" {...getCollapseProps()}>
        {LOCATION_TYPE_OPTIONS.map((option) => {
          const checkboxId = `locationTypeCheckBox-${option.value}`;
          const isSelected = selectedValues.includes(option.value);
          return (
            <div key={option.value} className="inline-flex items-center gap-4">
              <input
                type="checkbox"
                id={checkboxId}
                checked={isSelected}
                className={
                  "w-4 h-4 form-checkbox cursor-pointer border border-gray-300" +
                  " rounded-sm text-primary focus:ring-primary [accent-color:var(--locator-filter-accent-color)]"
                }
                onChange={() => onChange(option.value, !isSelected)}
              />
              <label htmlFor={checkboxId}>
                <Body>{t(option.labelKey, option.defaultLabel)}</Body>
              </label>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface DistanceFilterProps {
  onChange: (distance: number, unit: DistanceUnit) => void;
  selectedDistanceOption: number | null;
  unit: DistanceUnit;
  accentColorCssValue: string;
}

const DistanceFilter = ({
  onChange,
  selectedDistanceOption,
  unit,
  accentColorCssValue,
}: DistanceFilterProps) => {
  const { t } = useTranslation();
  const { isExpanded, getToggleProps, getCollapseProps } = useCollapse({
    defaultExpanded: true,
  });
  const iconClassName = isExpanded
    ? "w-3 text-gray-400"
    : "w-3 text-gray-400 transform rotate-180";
  const distanceOptions = [5, 10, 25, 50];

  return (
    <div className="flex flex-col gap-4">
      <button
        className="w-full flex justify-between items-center font-bold font-body-fontFamily text-body-fontSize"
        {...getToggleProps()}
      >
        {t("distance", "Distance")}
        <FaChevronUp className={iconClassName} />
      </button>
      <div {...getCollapseProps()}>
        {distanceOptions.map((distanceOption) => (
          <div
            className="flex flex-row gap-4 items-center"
            id={`distanceOption-${distanceOption}`}
            key={distanceOption}
          >
            <button
              className="inline-flex bg-white"
              onClick={() => onChange(distanceOption, unit)}
              aria-label={`${t("selectDistanceLessThan", "Select distance less than")} ${distanceOption} ${translateDistanceUnit(t, unit, distanceOption)}`}
            >
              <div style={{ color: accentColorCssValue }}>
                {selectedDistanceOption === distanceOption ? (
                  <FaDotCircle />
                ) : (
                  <FaRegCircle />
                )}
              </div>
            </button>
            <Body className="inline-flex">
              {`< ${distanceOption} ${translateDistanceUnit(t, unit, distanceOption)}`}
            </Body>
          </div>
        ))}
      </div>
    </div>
  );
};

/** Field types of custom fields that Search can return facets for. */
const CUSTOM_FACET_FIELD_TYPES = [
  "type.option",
  "type.string",
  "type.boolean",
  "type.integer",
  "type.decimal",
  "type.float",
];

/**
 * Returns the custom fields (`c_...`) in the locator display fields that can be used as facets.
 * Nested fields (for example `c_cta.label`) and struct-like types are not facetable.
 * The label is the field's display name and the value is its field path.
 */
export function getCustomFacetFieldOptions(
  locatorDisplayFields?: Record<string, FieldTypeData>
): MultiSelectorOption<string>[] {
  return Object.entries(locatorDisplayFields ?? {})
    .filter(
      ([fieldId, field]) =>
        fieldId.startsWith("c_") &&
        !fieldId.includes(".") &&
        CUSTOM_FACET_FIELD_TYPES.includes(field.field_type_id)
    )
    .map(([fieldId, field]) => ({
      label: field.field_name || fieldId,
      value: fieldId,
    }));
}

/**
 * Returns the fields that can be selected as dynamic filters: the built-in options for the
 * entity types plus, when provided, the custom fields from the locator display fields.
 */
export function getFacetFieldOptions(
  entityTypes: LocatorEntityType[],
  locatorDisplayFields?: Record<string, FieldTypeData>
): MultiSelectorOption<string>[] {
  const facetFields: MultiSelectorOption<string>[] = [];
  const addedValues: Set<string> = new Set<string>();
  const addOption = (option: MultiSelectorOption<string>) => {
    if (option?.value && !addedValues.has(option.value)) {
      facetFields.push(option);
      addedValues.add(option.value);
    }
  };
  entityTypes.forEach((entityType) =>
    getFacetFieldOptionsForEntityType(entityType).forEach(addOption)
  );
  getCustomFacetFieldOptions(locatorDisplayFields).forEach(addOption);
  return facetFields.sort((a, b) => a.label.localeCompare(b.label));
}

function getFacetFieldOptionsForEntityType(
  entityType: LocatorEntityType
): MultiSelectorOption<string>[] {
  let filterOptions: MultiSelectorOption<string>[] = [
    {
      label: msg("fields.options.facets.city", "City"),
      value: "address.city",
    },
    {
      label: msg("fields.options.facets.postalCode", "Postal Code"),
      value: "address.postalCode",
    },
    {
      label: msg("fields.options.facets.region", "Region"),
      value: "address.region",
    },
    {
      label: msg("fields.options.facets.brandName", "Brand Name"),
      value: "brandReference.name",
    },
  ];
  switch (entityType) {
    case "location":
      filterOptions = filterOptions.concat(
        {
          label: msg("fields.options.facets.associations", "Associations"),
          value: "associations",
        },
        {
          label: msg("fields.options.facets.brands", "Brands"),
          value: "brands",
        },
        {
          label: msg("fields.options.facets.keywords", "Keywords"),
          value: KEYWORDS_FIELD,
        },
        {
          label: msg("fields.options.facets.languages", "Languages"),
          value: "languages",
        },
        {
          label: msg("fields.options.facets.paymentOptions", "Payment Options"),
          value: "paymentOptions",
        },
        {
          label: msg("fields.options.facets.products", "Products"),
          value: "products",
        },
        {
          label: msg("fields.options.facets.services", "Services"),
          value: "services",
        },
        {
          label: msg("fields.options.facets.specialties", "Specialties"),
          value: "specialities",
        }
      );
      break;
    case "restaurant":
      filterOptions = filterOptions.concat(
        {
          label: msg(
            "fields.options.facets.acceptsReservations",
            "Accepts Reservations"
          ),
          value: "acceptsReservations",
        },
        {
          label: msg("fields.options.facets.associations", "Associations"),
          value: "associations",
        },
        {
          label: msg("fields.options.facets.brands", "Brands"),
          value: "brands",
        },
        {
          label: msg("fields.options.facets.keywords", "Keywords"),
          value: KEYWORDS_FIELD,
        },
        {
          label: msg("fields.options.facets.languages", "Languages"),
          value: "languages",
        },
        {
          label: msg("fields.options.facets.mealsServed", "Meals Served"),
          value: "mealsServed",
        },
        {
          label: msg("fields.options.facets.neighborhood", "Neighborhood"),
          value: "neighborhood",
        },
        {
          label: msg("fields.options.facets.paymentOptions", "Payment Options"),
          value: "paymentOptions",
        },
        {
          label: msg(
            "fields.options.facets.pickupAndDeliveryServices",
            "Pickup and Delivery Services"
          ),
          value: "pickupAndDeliveryServices",
        },
        {
          label: msg("fields.options.facets.priceRange", "Price Range"),
          value: "priceRange",
        },
        {
          label: msg("fields.options.facets.services", "Services"),
          value: "services",
        },
        {
          label: msg("fields.options.facets.specialties", "Specialties"),
          value: "specialities",
        }
      );
      break;
    case "healthcareFacility":
      filterOptions = filterOptions.concat(
        {
          label: msg(
            "fields.options.facets.acceptingNewPatients",
            "Accepting New Patients"
          ),
          value: "acceptingNewPatients",
        },
        {
          label: msg(
            "fields.options.facets.conditionsTreated",
            "Conditions Treated"
          ),
          value: "conditionsTreated",
        },
        {
          label: msg(
            "fields.options.facets.insuranceAccepted",
            "Insurance Accepted"
          ),
          value: "insuranceAccepted",
        },
        {
          label: msg("fields.options.facets.paymentOptions", "Payment Options"),
          value: "paymentOptions",
        },
        {
          label: msg("fields.options.facets.services", "Services"),
          value: "services",
        }
      );
      break;
    case "healthcareProfessional":
      filterOptions = filterOptions.concat(
        {
          label: msg(
            "fields.options.facets.acceptingNewPatients",
            "Accepting New Patients"
          ),
          value: "acceptingNewPatients",
        },
        {
          label: msg(
            "fields.options.facets.admittingHospitals",
            "Admitting Hospitals"
          ),
          value: "admittingHospitals",
        },
        {
          label: msg("fields.options.facets.brands", "Brands"),
          value: "brands",
        },
        {
          label: msg("fields.options.facets.certifications", "Certifications"),
          value: "certifications",
        },
        {
          label: msg(
            "fields.options.facets.conditionsTreated",
            "Conditions Treated"
          ),
          value: "conditionsTreated",
        },
        {
          label: msg("fields.options.facets.degrees", "Degrees"),
          value: "degrees",
        },
        {
          label: msg("fields.options.facets.gender", "Gender"),
          value: "gender",
        },
        {
          label: msg(
            "fields.options.facets.insuranceAccepted",
            "Insurance Accepted"
          ),
          value: "insuranceAccepted",
        },
        {
          label: msg("fields.options.facets.languages", "Languages"),
          value: "languages",
        },
        {
          label: msg("fields.options.facets.neighborhood", "Neighborhood"),
          value: "neighborhood",
        },
        {
          label: msg("fields.options.facets.officeName", "Office Name"),
          value: "officeName",
        },
        {
          label: msg("fields.options.facets.services", "Services"),
          value: "services",
        }
      );
      break;
    case "hotel":
      filterOptions = filterOptions.concat(
        { label: msg("fields.options.facets.bar", "Bar"), value: "bar" },
        {
          label: msg("fields.options.facets.catsAllowed", "Cats Allowed"),
          value: "catsAllowed",
        },
        {
          label: msg("fields.options.facets.dogsAllowed", "Dogs Allowed"),
          value: "dogsAllowed",
        },
        {
          label: msg("fields.options.facets.parking", "Parking"),
          value: "parking",
        },
        { label: msg("fields.options.facets.pools", "Pools"), value: "pools" }
      );
      break;
    case "financialProfessional":
      filterOptions = filterOptions.concat(
        {
          label: msg("fields.options.facets.certifications", "Certifications"),
          value: "certifications",
        },
        {
          label: msg("fields.options.facets.interests", "Interests"),
          value: "interests",
        },
        {
          label: msg("fields.options.facets.languages", "Languages"),
          value: "languages",
        },
        {
          label: msg("fields.options.facets.services", "Services"),
          value: "services",
        },
        {
          label: msg("fields.options.facets.specialties", "Specialties"),
          value: "specialties",
        },
        {
          label: msg(
            "fields.options.facets.yearsOfExperience",
            "Years of Experience"
          ),
          value: "yearsOfExperience",
        }
      );
      break;
    default:
      break;
  }
  return filterOptions;
}

/**
 * Returns true if the given filter is a "near" filter on the builtin.location field; otherwise,
 * returns false.
 */
const isLocationNearFilter = (filter: SelectableStaticFilter) =>
  filter.filter.kind === "fieldValue" &&
  filter.filter.fieldId === LOCATION_FIELD &&
  filter.filter.matcher === Matcher.Near;

/**
 * Returns true if the given filter is an "open at" filter on the builtin.hours field; otherwise,
 * returns false.
 */
const isOpenNowFilter = (filter: SelectableStaticFilter) =>
  filter.filter.kind === "fieldValue" &&
  filter.filter.fieldId === HOURS_FIELD &&
  filter.filter.matcher === Matcher.OpenAt;

/**
 * Builds a "near" static filter on the builtin.location field from a previous near filter
 * value, with optional overrides for display name and radius
 */
export function buildNearLocationFilterFromPrevious(
  previousValue: NearFilterValue,
  displayName?: string,
  radius?: number
): SelectableStaticFilter {
  return {
    selected: true,
    displayName,
    filter: {
      kind: "fieldValue",
      fieldId: LOCATION_FIELD,
      value: {
        ...previousValue,
        radius: radius ?? previousValue.radius,
      },
      matcher: Matcher.Near,
    },
  };
}

/**
 * Builds a "near" static filter on the builtin.location field from given coordinates, with
 * optional radius and display name.
 */
export function buildNearLocationFilterFromCoords(
  lat: number,
  lng: number,
  radius: number,
  displayName?: string
): SelectableStaticFilter {
  return {
    selected: true,
    displayName,
    filter: {
      kind: "fieldValue",
      fieldId: LOCATION_FIELD,
      value: {
        lat,
        lng,
        radius,
      },
      matcher: Matcher.Near,
    },
  };
}

/**
 * Builds an "equals" static filter on the builtin.location field from a previous equals filter,
 * with a new display name.
 */
export function buildEqualsLocationFilter(
  filter: FieldValueFilter,
  newDisplayName: string
): SelectableStaticFilter {
  return {
    displayName: newDisplayName,
    selected: true,
    filter: {
      kind: "fieldValue",
      fieldId: filter.fieldId,
      value: filter.value,
      matcher: Matcher.Equals,
    },
  };
}

/**
 * Helper function to iterate through a list of static filters and update all near filters on the
 * location field to have the new radius.
 */
export function updateRadiusInNearFiltersOnLocationField(
  filters: SelectableStaticFilter[],
  newRadius: number
): SelectableStaticFilter[] {
  return filters.map((filter) => {
    if (isLocationNearFilter(filter)) {
      const previousFilter = filter.filter as FieldValueStaticFilter;
      const previousValue = previousFilter.value as NearFilterValue;
      return {
        ...filter,
        filter: {
          ...previousFilter,
          value: {
            ...previousValue,
            radius: newRadius,
          },
        },
      } as SelectableStaticFilter;
    }

    return filter;
  });
}

/**
 * Helper function to iterate through a list of static filters and set the selected field to
 * false on any Open Now filters.
 */
export function deselectOpenNowFilters(
  filters: SelectableStaticFilter[]
): SelectableStaticFilter[] {
  return filters.map((filter) => {
    if (isOpenNowFilter(filter)) {
      return {
        ...filter,
        selected: false,
      };
    }

    return filter;
  });
}

/**
 * Returns true if the given filter is an "equals" filter on the c_locationType field.
 */
const isLocationTypeFilter = (filter: SelectableStaticFilter) =>
  filter.filter.kind === "fieldValue" &&
  filter.filter.fieldId === LOCATION_TYPE_FIELD &&
  filter.filter.matcher === Matcher.Equals;

/**
 * Builds one "equals" static filter per c_locationType option. Selected filters on the same
 * field are combined with OR by Search, so a location matches if its type is any selected one.
 * Unselected filters are kept (selected: false) so they can be toggled without being re-added.
 */
export function buildLocationTypeFilters(
  selectedValues: string[],
  getDisplayName: (option: (typeof LOCATION_TYPE_OPTIONS)[number]) => string
): SelectableStaticFilter[] {
  return LOCATION_TYPE_OPTIONS.map((option) => ({
    filter: {
      kind: "fieldValue",
      fieldId: LOCATION_TYPE_FIELD,
      matcher: Matcher.Equals,
      value: option.value,
    },
    selected: selectedValues.includes(option.value),
    displayName: getDisplayName(option),
  }));
}

/**
 * Returns the c_locationType option values that are currently selected in the given filters.
 */
export function getSelectedLocationTypes(
  filters: SelectableStaticFilter[] | undefined
): string[] {
  return (filters ?? [])
    .filter(
      (filter) =>
        isLocationTypeFilter(filter) &&
        filter.selected &&
        typeof (filter.filter as FieldValueStaticFilter).value === "string"
    )
    .map((filter) => (filter.filter as FieldValueStaticFilter).value as string);
}

/**
 * Helper function to iterate through a list of static filters and set the selected field to
 * false on any Location Type filters.
 */
export function deselectLocationTypeFilters(
  filters: SelectableStaticFilter[]
): SelectableStaticFilter[] {
  return filters.map((filter) =>
    isLocationTypeFilter(filter) ? { ...filter, selected: false } : filter
  );
}
