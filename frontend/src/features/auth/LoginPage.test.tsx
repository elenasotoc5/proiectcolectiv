import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import en from "@/i18n/locales/en";
import ro from "@/i18n/locales/ro";
import LoginPage from "./LoginPage";

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    await act(() => i18n.changeLanguage("en"));
});

function renderLogin() {
    return render(
        <LoginPage onNavigateBack={vi.fn()} onNavigateToRegister={vi.fn()} onLoginSuccess={vi.fn()} />,
    );
}

it("switches the page to Romanian from the language switcher", async () => {
    renderLogin();
    expect(screen.getByRole("heading", { name: en.auth.login.title })).toBeTruthy();

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "ro" })));

    expect(i18n.resolvedLanguage).toBe("ro");
    expect(screen.getByRole("heading", { name: ro.auth.login.title })).toBeTruthy();
    expect(screen.getByRole("button", { name: "ro" }).getAttribute("aria-pressed")).toBe("true");
});

it("translates the login API error and keeps it in sync with the language", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
        Response.json({ errorCode: 401, message: "Invalid email or password" }, { status: 401 }),
    ));
    await act(() => i18n.changeLanguage("ro"));
    renderLogin();

    fireEvent.change(screen.getByLabelText(ro.auth.emailLabel), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText(ro.auth.passwordLabel), { target: { value: "wrong-password" } });
    fireEvent.submit(screen.getByRole("button", { name: new RegExp(ro.auth.login.submit) }).closest("form")!);

    expect((await screen.findByRole("alert")).textContent).toBe(ro.apiErrors.invalidCredentials);

    await act(() => i18n.changeLanguage("en"));
    expect(screen.getByRole("alert").textContent).toBe(en.apiErrors.invalidCredentials);
});

it("uses the selected language for native form validation messages", async () => {
    await act(() => i18n.changeLanguage("ro"));
    renderLogin();
    const email = screen.getByLabelText(ro.auth.emailLabel) as HTMLInputElement;

    expect(email.form!.checkValidity()).toBe(false);
    expect(email.validationMessage).toBe(ro.common.validation.valueMissing);
});
