import { User } from "../../../src/models/user";

describe("Authentication", () => {
  let user: User;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { isBusiness: false }).then((u: User) => {
      user = u;
    });
  });

  it("should allow a user to sign up", () => {
    const newUsername = `testuser_${Date.now()}`;
    const firstName = "Test";
    const lastName = "User";
    const password = "s3cretPassword";

    cy.visit("/signup");

    cy.getBySel("signup-title").should("contain", "Sign Up");
    cy.getBySel("signup-first-name").type(firstName);
    cy.getBySel("signup-last-name").type(lastName);
    cy.getBySel("signup-username").type(newUsername);
    cy.getBySel("signup-password").type(password);
    cy.getBySel("signup-confirmPassword").type(password);
    cy.getBySel("signup-submit").click();

    // After successful sign up, onboarding dialog appears requiring a bank account setup
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started with Real World App");
    cy.getBySel("user-onboarding-next").click();

    // Fill out bank account form in onboarding
    cy.getBySel("bankaccount-bankName-input").type("Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Verify user is redirected to the home feed and logged in
    cy.location("pathname").should("equal", "/");
    cy.getBySel("sidenav-username").should("contain", newUsername);
  });

  it("should allow a user to sign in and sign out", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type(user.username);
    cy.getBySel("signin-password").type(Cypress.env("defaultPassword") || "s3cret");
    cy.getBySel("signin-submit").click();

    // Handle onboarding if bank account is missing for the seeded user
    cy.get("body").then(($body) => {
      if ($body.find("[data-test=user-onboarding-dialog]").length > 0) {
        cy.getBySel("user-onboarding-next").click();
        cy.getBySel("bankaccount-bankName-input").type("Test Bank");
        cy.getBySel("bankaccount-routingNumber-input").type("123456789");
        cy.getBySel("bankaccount-accountNumber-input").type("987654321");
        cy.getBySel("bankaccount-submit").click();
        cy.getBySel("user-onboarding-next").click();
      }
    });

    cy.location("pathname").should("equal", "/");
    cy.getBySel("sidenav-username").should("contain", user.username);

    // Sign out workflow
    if (Cypress.config("viewportWidth") < Cypress.env("mobileViewportWidthBreakpoint")) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-signout").click();

    cy.location("pathname").should("equal", "/signin");
    cy.getBySel("signin-username").should("be.visible");
  });

  it("should display validation errors on sign in with invalid input", () => {
    cy.visit("/signin");

    cy.getBySel("signin-submit").should("be.disabled");

    cy.getBySel("signin-username").type("a");
    cy.getBySel("signin-username").clear();
    cy.getBySel("signin-password").type("12");
    cy.getBySel("signin-password").clear();

    cy.getBySel("signin-username").blur();
    cy.getBySel("signin-password").blur();

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display an error message on sign in with incorrect credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type(user.username);
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password.");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should redirect unauthenticated users to signin when accessing protected routes", () => {
    cy.visit("/bankaccounts");
    cy.location("pathname").should("equal", "/signin");

    cy.visit("/notifications");
    cy.location("pathname").should("equal", "/signin");
  });
});
