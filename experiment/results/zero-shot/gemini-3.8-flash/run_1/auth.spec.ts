import { isMobile } from "../../support/utils";
import { User } from "../../../src/models/user";

describe("Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page", () => {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should display error message on invalid credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("invalidUser");
    cy.getBySel("signin-password").type("wrongPassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password.");
  });

  it("should display validation errors for required fields on signin", () => {
    cy.visit("/signin");

    // Username is required when blurred
    cy.getBySel("signin-username").focus().blur();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    // Password validation requires at least 4 characters
    cy.getBySel("signin-password").type("abc");
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display validation errors on signup form", () => {
    cy.visit("/signup");

    // First Name validation
    cy.getBySel("signup-first-name").focus().blur();
    cy.get("#firstName-helper-text")
      .should("be.visible")
      .and("contain", "First Name is required");

    // Last Name validation
    cy.getBySel("signup-last-name").focus().blur();
    cy.get("#lastName-helper-text")
      .should("be.visible")
      .and("contain", "Last Name is required");

    // Username validation
    cy.getBySel("signup-username").focus().blur();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    // Password min length validation
    cy.getBySel("signup-password").type("123");
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    // Confirm Password mismatch validation
    cy.getBySel("signup-password").clear().type("password123");
    cy.getBySel("signup-confirmPassword").type("password321");
    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should allow a visitor to sign up and complete onboarding", () => {
    const timestamp = Date.now();
    const newUser = {
      firstName: "Jane",
      lastName: "Doe",
      username: `janedoe_${timestamp}`,
      password: "password123",
      bankName: "Real World Bank",
      routingNumber: "123456789",
      accountNumber: "987654321",
    };

    cy.visit("/signup");

    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);

    cy.getBySel("signup-submit").should("not.be.disabled").click();

    cy.location("pathname").should("equal", "/signin");

    // Log in with newly registered user
    cy.login(newUser.username, newUser.password);

    // Onboarding dialog step 1: Get Started
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    // Onboarding dialog step 2: Create Bank Account
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Create Bank Account");
    cy.getBySel("bankaccount-bankName-input").type(newUser.bankName);
    cy.getBySel("bankaccount-routingNumber-input").type(newUser.routingNumber);
    cy.getBySel("bankaccount-accountNumber-input").type(newUser.accountNumber);
    cy.getBySel("bankaccount-submit").click();

    // Onboarding dialog step 3: Finished
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    cy.getBySel("user-onboarding-dialog").should("not.exist");
    cy.location("pathname").should("equal", "/");
  });

  it("should allow an existing user to sign in and sign out", () => {
    cy.database("find", "users").then((user: User) => {
      cy.login(user.username, defaultPassword);

      cy.location("pathname").should("equal", "/");

      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
      }

      cy.getBySel("sidenav-username").should("contain", user.username);
      cy.getBySel("sidenav-signout").click();

      cy.location("pathname").should("equal", "/signin");
    });
  });

  it("should remember user session after login with remember me checked", () => {
    cy.database("find", "users").then((user: User) => {
      cy.login(user.username, defaultPassword, true);

      cy.location("pathname").should("equal", "/");
      cy.getCookie("connect.sid").should("have.property", "expiry");

      // Verify session persists across page reload
      cy.reload();
      cy.location("pathname").should("equal", "/");
    });
  });
});
