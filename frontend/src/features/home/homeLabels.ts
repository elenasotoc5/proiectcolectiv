import { useCallback } from "react";
import { useTranslation } from "react-i18next";

const HOUSING_TYPE_KEYS = {
    "Entire Apartment": "entireApartment",
    "Private Room in Shared Apartment": "privateRoom",
    "Studio Apartment": "studio",
    "House / Villa": "houseVilla",
    "Townhouse / Loft": "townhouseLoft",
    "Suburban Home with Garden": "suburbanHome",
} as const;

const AMENITY_KEYS = {
    "Wi-Fi": "wifi",
    "Kitchen": "kitchen",
    "Washing Machine": "washingMachine",
    "Air Conditioning": "airConditioning",
    "Heating": "heating",
    "Parking": "parking",
    "Balcony": "balcony",
    "Workspace": "workspace",
    "TV": "tv",
    "Pet Friendly": "petFriendly",
} as const;

export const HOUSING_TYPES = Object.keys(HOUSING_TYPE_KEYS) as (keyof typeof HOUSING_TYPE_KEYS)[];
export const AMENITIES = Object.keys(AMENITY_KEYS) as (keyof typeof AMENITY_KEYS)[];

function hasKey<T extends object>(map: T, value: string): value is Extract<keyof T, string> {
    return Object.prototype.hasOwnProperty.call(map, value);
}

export function useHomeLabels() {
    const { t } = useTranslation();

    const housingTypeLabel = useCallback(
        (value: string) => hasKey(HOUSING_TYPE_KEYS, value)
            ? t(`homes.housingTypes.${HOUSING_TYPE_KEYS[value]}`)
            : value,
        [t],
    );

    const amenityLabel = useCallback(
        (value: string) => hasKey(AMENITY_KEYS, value)
            ? t(`homes.amenities.${AMENITY_KEYS[value]}`)
            : value,
        [t],
    );

    return { housingTypeLabel, amenityLabel };
}
