import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as Dialog from "@radix-ui/react-dialog";
import { describe, expect, it, vi } from "vitest";
import {
  buildLocationTypeFilters,
  deselectLocationTypeFilters,
  FilterModal,
  getCustomFacetFieldOptions,
  getFacetFieldOptions,
  getSelectedLocationTypes,
} from "../library/shared/sectionSupport/locator/Filters.tsx";
import { KILOMETER } from "../library/shared/sectionSupport/locator/distanceUnits.ts";
import { VisualEditorProvider } from "./TestVisualEditorProvider.tsx";

vi.mock("@yext/search-headless-react", async () => {
  const actual = await vi.importActual<
    typeof import("@yext/search-headless-react")
  >("@yext/search-headless-react");
  return {
    ...actual,
    useSearchState: (selector: (state: any) => unknown) =>
      selector({
        filters: {
          facets: [
            {
              fieldId: "keywords",
              options: [{ matcher: actual.Matcher.Equals, value: "retail" }],
            },
            {
              fieldId: "services",
              options: [{ matcher: actual.Matcher.Equals, value: "delivery" }],
            },
            {
              fieldId: "languages",
              options: [{ matcher: actual.Matcher.Equals, value: "French" }],
            },
            {
              fieldId: "yearsOfExperience",
              options: [
                {
                  matcher: actual.Matcher.Between,
                  value: {
                    start: {
                      matcher: actual.Matcher.GreaterThanOrEqualTo,
                      value: 5,
                    },
                  },
                },
              ],
            },
          ],
        },
      }),
  };
});

vi.mock("@yext/search-ui-react", async () => {
  const actual = await vi.importActual<typeof import("@yext/search-ui-react")>(
    "@yext/search-ui-react"
  );

  return {
    ...actual,
    AppliedFilters: () => null,
    Facets: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
    StandardFacet: ({
      fieldId,
      label,
    }: {
      fieldId: string;
      label?: string;
    }) => (
      <div
        data-testid={`facet-${fieldId}`}
        data-label={label}
        data-type="standard"
      />
    ),
    NumericalFacet: ({
      fieldId,
      label,
    }: {
      fieldId: string;
      label?: string;
    }) => (
      <div
        data-testid={`facet-${fieldId}`}
        data-label={label}
        data-type="numerical"
      />
    ),
  };
});

const renderFilterModal = (
  keywordsDisplayName?: React.ComponentProps<
    typeof FilterModal
  >["keywordsDisplayName"],
  defaultOpen = true
) =>
  render(
    <VisualEditorProvider templateProps={{ document: { locale: "fr" } }}>
      <Dialog.Root defaultOpen={defaultOpen} modal>
        <Dialog.Trigger asChild>
          <button>Filter</button>
        </Dialog.Trigger>
        <FilterModal
          showOpenNowOption={false}
          isOpenNowSelected={false}
          showDistanceOptions={false}
          selectedDistanceOption={null}
          distanceUnit={KILOMETER}
          handleOpenNowClick={vi.fn()}
          handleDistanceClick={vi.fn()}
          handleClearFiltersClick={vi.fn()}
          accentColorCssValue="#000"
          keywordsDisplayName={keywordsDisplayName}
        />
      </Dialog.Root>
    </VisualEditorProvider>
  );

describe("FilterModal", () => {
  it("uses the current-locale display name only for the Keywords facet", () => {
    renderFilterModal({
      en: "Store Type",
      fr: "Type de magasin",
      hasLocalizedValue: "true",
    });

    expect(screen.getByTestId("facet-keywords").dataset.label).toBe(
      "Type de magasin"
    );
    expect(screen.getByTestId("facet-services").dataset.label).toBeUndefined();
    expect(screen.getByTestId("facet-languages").dataset.label).toBeUndefined();
    expect(screen.getByTestId("facet-yearsOfExperience").dataset).toMatchObject(
      {
        type: "numerical",
      }
    );
  });

  it("leaves the Keywords label undefined when the current locale is missing", () => {
    renderFilterModal({
      en: "Store Type",
      hasLocalizedValue: "true",
    });

    expect(screen.getByTestId("facet-keywords").dataset.label).toBeUndefined();
  });

  it("moves, traps, and restores focus for the filter dialog", async () => {
    renderFilterModal(undefined, false);

    const filterButton = screen.getByRole("button", { name: "Filter" });
    fireEvent.click(filterButton);

    const dialog = screen.getByRole("dialog");
    const title = screen.getByText("Affinez votre recherche");
    const closeButton = screen.getByRole("button", { name: "Fermer" });
    const clearAllButton = screen.getByRole("button", { name: "Tout effacer" });
    expect(filterButton.getAttribute("aria-controls")).toBe(dialog.id);
    expect(dialog.getAttribute("aria-labelledby")).toBe(title.id);
    await waitFor(() => expect(closeButton).toHaveFocus());

    fireEvent.keyDown(closeButton, { key: "Tab", shiftKey: true });
    expect(clearAllButton).toHaveFocus();

    fireEvent.keyDown(clearAllButton, { key: "Tab" });
    expect(closeButton).toHaveFocus();

    fireEvent.keyDown(closeButton, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(filterButton).toHaveFocus();
    });

    fireEvent.click(filterButton);
    const reopenedCloseButton = screen.getByRole("button", { name: "Fermer" });
    await waitFor(() => expect(reopenedCloseButton).toHaveFocus());
    fireEvent.click(reopenedCloseButton);
    await waitFor(() => expect(filterButton).toHaveFocus());
  });
});

describe("Location Type filter", () => {
  const renderLocationTypeModal = (
    props: Partial<React.ComponentProps<typeof FilterModal>> = {}
  ) =>
    render(
      <VisualEditorProvider templateProps={{ document: { locale: "en" } }}>
        <Dialog.Root defaultOpen modal>
          <FilterModal
            showOpenNowOption={false}
            isOpenNowSelected={false}
            showDistanceOptions={false}
            selectedDistanceOption={null}
            distanceUnit={KILOMETER}
            handleOpenNowClick={vi.fn()}
            handleDistanceClick={vi.fn()}
            handleClearFiltersClick={vi.fn()}
            accentColorCssValue="#000"
            {...props}
          />
        </Dialog.Root>
      </VisualEditorProvider>
    );

  it("does not render the group when the setting is off", () => {
    renderLocationTypeModal({ handleLocationTypeClick: vi.fn() });
    expect(screen.queryByText("Location Type")).toBeNull();
    expect(screen.queryByLabelText("Scoop Shop")).toBeNull();
  });

  it("renders a checkbox per option and reflects the selected values", () => {
    renderLocationTypeModal({
      showLocationTypeOption: true,
      selectedLocationTypes: ["Cinema"],
      handleLocationTypeClick: vi.fn(),
    });
    expect(screen.getByText("Location Type")).toBeTruthy();
    const isChecked = (name: string) =>
      (screen.getByLabelText(name) as HTMLInputElement).checked;
    expect(isChecked("Scoop Shop")).toBe(false);
    expect(isChecked("Catering Hub")).toBe(false);
    expect(isChecked("Cinema")).toBe(true);
  });

  it("reports the option value and the new checked state on change", () => {
    const handleLocationTypeClick = vi.fn();
    renderLocationTypeModal({
      showLocationTypeOption: true,
      selectedLocationTypes: ["Cinema"],
      handleLocationTypeClick,
    });
    fireEvent.click(screen.getByLabelText("Scoop Shop"));
    expect(handleLocationTypeClick).toHaveBeenLastCalledWith(
      "Scoop Shop",
      true
    );
    fireEvent.click(screen.getByLabelText("Cinema"));
    expect(handleLocationTypeClick).toHaveBeenLastCalledWith("Cinema", false);
  });
});

describe("Location Type static filters", () => {
  const label = (option: { defaultLabel: string }) => option.defaultLabel;

  it("builds an equals filter per option and marks only the selected ones", () => {
    const filters = buildLocationTypeFilters(["Catering Hub"], label);
    expect(filters).toEqual([
      {
        filter: {
          kind: "fieldValue",
          fieldId: "c_locationType",
          matcher: "$eq",
          value: "Scoop Shop",
        },
        selected: false,
        displayName: "Scoop Shop",
      },
      {
        filter: {
          kind: "fieldValue",
          fieldId: "c_locationType",
          matcher: "$eq",
          value: "Catering Hub",
        },
        selected: true,
        displayName: "Catering Hub",
      },
      {
        filter: {
          kind: "fieldValue",
          fieldId: "c_locationType",
          matcher: "$eq",
          value: "Cinema",
        },
        selected: false,
        displayName: "Cinema",
      },
    ]);
  });

  it("reads the selected values back from the filters and ignores other filters", () => {
    const filters = [
      ...buildLocationTypeFilters(["Scoop Shop", "Cinema"], label),
      {
        filter: {
          kind: "fieldValue" as const,
          fieldId: "services",
          matcher: "$eq" as never,
          value: "Scoop Shop",
        },
        selected: true,
      },
    ];
    expect(getSelectedLocationTypes(filters)).toEqual(["Scoop Shop", "Cinema"]);
    expect(getSelectedLocationTypes(undefined)).toEqual([]);
  });

  it("deselects only the location type filters", () => {
    const other = {
      filter: {
        kind: "fieldValue" as const,
        fieldId: "services",
        matcher: "$eq" as never,
        value: "x",
      },
      selected: true,
    };
    const result = deselectLocationTypeFilters([
      ...buildLocationTypeFilters(["Scoop Shop"], label),
      other,
    ]);
    expect(getSelectedLocationTypes(result)).toEqual([]);
    expect(result.at(-1)).toBe(other);
  });
});

describe("Dynamic filter field options", () => {
  const displayFields = {
    name: {
      field_id: "name",
      field_name: "Name",
      field_type: {},
      field_type_id: "type.string",
    },
    c_locationType: {
      field_id: "c_locationType",
      field_name: "Location Type",
      field_type: {},
      field_type_id: "type.option",
    },
    c_hasCake: {
      field_id: "c_hasCake",
      field_name: "Sells Ice Cream Cakes",
      field_type: {},
      field_type_id: "type.boolean",
    },
    c_locatorCTA1: {
      field_id: "c_locatorCTA1",
      field_name: "Locator CTA 1",
      field_type: {},
      field_type_id: "type.cta",
    },
    "c_locatorCTA1.label": {
      field_id: "c_locatorCTA1.label",
      field_name: "Label",
      field_type: {},
      field_type_id: "type.string",
    },
  };

  it("only offers facetable custom fields, labelled with their display name", () => {
    expect(getCustomFacetFieldOptions(displayFields)).toEqual([
      { label: "Location Type", value: "c_locationType" },
      { label: "Sells Ice Cream Cakes", value: "c_hasCake" },
    ]);
    expect(getCustomFacetFieldOptions(undefined)).toEqual([]);
  });

  it("keeps the built-in options and adds custom fields without duplicates", () => {
    const builtIn = getFacetFieldOptions(["location"]);
    const options = getFacetFieldOptions(["location"], {
      ...displayFields,
      c_locationType: displayFields.c_locationType,
    });
    expect(options.length).toBe(builtIn.length + 2);
    const values = options.map((option) => option.value);
    expect(builtIn.every((option) => values.includes(option.value))).toBe(true);
    expect(values).toContain("c_locationType");
    expect(values).toContain("c_hasCake");
    expect(values).not.toContain("name");
    expect(new Set(values).size).toBe(values.length);
  });

  it("returns only the built-in options when there are no display fields", () => {
    expect(getFacetFieldOptions(["location"], undefined)).toEqual(
      getFacetFieldOptions(["location"])
    );
  });
});
