/// <reference types="cypress" />

describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page when accessing protected routes", () => {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");

    cy.visit("/settings");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should display error message with invalid sign in credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("InvalidUser");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password.");
  });

  it("should validate required fields and password length on sign in form", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("user").clear().blur();
    cy.contains("Username is required").should("be.visible");

    cy.getBySel("signin-password").type("123").blur();
    cy.contains("Password must contain at least 4 characters").should("be.visible");

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should allow an existing user to sign in successfully", () => {
    cy.database("find", "users").then((user: any) => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(user.username);
      cy.getBySel("signin-password").type(Cypress.env("defaultPassword"));
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("not.equal", "/signin");
      cy.getBySel("sidenav-username").should("contain", user.username);
    });
  });

  it("should validate required fields and password matching on sign up form", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").focus().blur();
    cy.contains("First Name is required").should("be.visible");

    cy.getBySel("signup-last-name").focus().blur();
    cy.contains("Last Name is required").should("be.visible");

    cy.getBySel("signup-username").focus().blur();
    cy.contains("Username is required").should("be.visible");

    cy.getBySel("signup-password").type("123").blur();
    cy.contains("Password must contain at least 4 characters").should("be.visible");

    cy.getBySel("signup-password").clear().type("s3cret");
    cy.getBySel("signup-confirmPassword").type("differentPassword").blur();
    cy.contains("Password does not match").should("be.visible");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should allow a new user to sign up and present onboarding dialog", () => {
    const newUser = {
      firstName: "Jane",
      lastName: "Doe",
      username: `janedoe_${Date.now()}`,
      password: "password123",
    };

    cy.visit("/signup");

    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);
    cy.getBySel("signup-submit").click();

    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
  });

  it("should log out an authenticated user", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, Cypress.env("defaultPassword"));

      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");
    });
  });
});
