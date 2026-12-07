import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import RegisterPage from "./RegisterPage";

vi.mock("@/components/ui/checkbox", () => ({
    Checkbox: ({
        checked,
        onCheckedChange,
        ...props
    }: {
        checked: boolean;
        onCheckedChange: (checked: boolean) => void;
    }) => (
        <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            data-state={checked ? "checked" : "unchecked"}
            onClick={() => onCheckedChange(!checked)}
            {...props}
        />
    ),
}));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

function renderRegisterPage() {
    return render(
        <MemoryRouter>
            <RegisterPage onNavigateBack={() => {}} />
        </MemoryRouter>,
    );
}

function fillRequiredFields() {
    fireEvent.change(screen.getByLabelText("First name"), { target: { value: "Jane" } });
    fireEvent.change(screen.getByLabelText("Last name"), { target: { value: "Doe" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "jane@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText("Confirm password"), { target: { value: "password123" } });
}

it("requires explicit acceptance before sending the registration request", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderRegisterPage();

    const checkbox = screen.getByRole("checkbox");
    expect(checkbox.getAttribute("data-state")).toBe("unchecked");
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    expect(screen.getByText("You must accept the Terms and Conditions to register.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
});

it("sends an explicit accepted value when the user checks the box", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
        Response.json({ id: 1 }, { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderRegisterPage();

    fillRequiredFields();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create Account" }));

    await screen.findByText("Account created successfully! You can now log in.");
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(requestBody.termsAccepted).toBe(true);
});
