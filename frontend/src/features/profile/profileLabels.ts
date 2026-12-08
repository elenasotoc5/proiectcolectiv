import { useCallback } from "react";
import { useTranslation } from "react-i18next";

const PREFERENCE_TAG_KEYS = {
    "Early Bird": "earlyBird",
    "Night Owl": "nightOwl",
    "Remote Worker": "remoteWorker",
    "Office Commuter": "officeCommuter",
    "Active & On-the-Go": "activeOnTheGo",
    "Peace & Quiet": "peaceQuiet",
    "Tech & Coding": "techCoding",
    "Gaming": "gaming",
    "Photography": "photography",
    "Arts & Museums": "artsMuseums",
    "Reading & Literature": "readingLiterature",
    "Music & Concerts": "musicConcerts",
    "Film & Cinema": "filmCinema",
    "Sports & Gym": "sportsGym",
    "Running": "running",
    "Hiking & Outdoors": "hikingOutdoors",
    "Cooking & Foodie": "cookingFoodie",
    "Coffee Culture": "coffeeCulture",
    "Cycling": "cycling",
    "Yoga & Wellness": "yogaWellness",
    "Social & Extrovert": "socialExtrovert",
    "Cozy & Introvert": "cozyIntrovert",
    "Food & Dining Out": "foodDiningOut",
    "Live Events": "liveEvents",
    "Language Exchange": "languageExchange",
    "Pet Lover": "petLover",
} as const;

const ACTIVITY_CATEGORY_KEYS = {
    "Food, Coffee & Dining": "foodCoffee",
    "Sports & Fitness": "sportsFitness",
    "Work & Productivity": "workProductivity",
    "Culture & Arts": "cultureArts",
    "Outdoors & Nature": "outdoorsNature",
    "Nightlife & Social": "nightlifeSocial",
    "Local Gems & Neighborhood": "localGems",
} as const;

type PreferenceTag = keyof typeof PREFERENCE_TAG_KEYS;

export const CURATED_PREFERENCES: { key: "dailyRoutine" | "hobbies" | "lifestyle" | "social"; emoji: string; tags: PreferenceTag[] }[] = [
    { key: "dailyRoutine", emoji: "⏰", tags: ["Early Bird", "Night Owl", "Remote Worker", "Office Commuter", "Active & On-the-Go", "Peace & Quiet"] },
    { key: "hobbies", emoji: "💻", tags: ["Tech & Coding", "Gaming", "Photography", "Arts & Museums", "Reading & Literature", "Music & Concerts", "Film & Cinema"] },
    { key: "lifestyle", emoji: "🏃", tags: ["Sports & Gym", "Running", "Hiking & Outdoors", "Cooking & Foodie", "Coffee Culture", "Cycling", "Yoga & Wellness"] },
    { key: "social", emoji: "🍻", tags: ["Social & Extrovert", "Cozy & Introvert", "Food & Dining Out", "Live Events", "Language Exchange", "Pet Lover"] },
];

export const ACTIVITY_CATEGORIES = Object.keys(ACTIVITY_CATEGORY_KEYS) as (keyof typeof ACTIVITY_CATEGORY_KEYS)[];

function hasKey<T extends object>(map: T, value: string): value is Extract<keyof T, string> {
    return Object.prototype.hasOwnProperty.call(map, value);
}

export function useProfileLabels() {
    const { t } = useTranslation();

    const preferenceLabel = useCallback(
        (value: string) => hasKey(PREFERENCE_TAG_KEYS, value)
            ? t(`profile.tags.${PREFERENCE_TAG_KEYS[value]}`)
            : value,
        [t],
    );

    const activityCategoryLabel = useCallback(
        (value: string) => hasKey(ACTIVITY_CATEGORY_KEYS, value)
            ? t(`profile.activityCategories.${ACTIVITY_CATEGORY_KEYS[value]}`)
            : value,
        [t],
    );

    const genderLabel = useCallback(
        (value: "Male" | "Female") => t(value === "Male" ? "profile.gender.male" : "profile.gender.female"),
        [t],
    );

    return { preferenceLabel, activityCategoryLabel, genderLabel };
}
