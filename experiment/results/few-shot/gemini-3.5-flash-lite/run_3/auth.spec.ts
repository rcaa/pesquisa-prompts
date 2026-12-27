/// <reference types="cypress" />

describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should allow a user to sign up, complete onboarding, and sign out", () => {
    cy.visit("/signup");

    cy.getBySel("signup-title").should("be.visible");
    cy.getBySel("signup-first-name").type("Jane");
    cy.getBySel("signup-last-name").type("Doe");
    cy.getBySel("signup-username").type("jandoe");
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("s3cret");
    cy.getBySel("signup-submit").click();

    // Verify redirect to signin and then login with newly created account
    cy.location("pathname").should("equal", "/signin");

    cy.server();
    cy.route("POST", "/login").as("loginUser");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.getBySel("signin-username").type("jandoe");
    cy.getBySel("signin-password").type("s3cret");
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser");
    cy.wait("@getUserProfile");

    // Onboarding dialog should appear for new users without a bank account
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started with Real World App");
    cy.getBySel("user-onboarding-next").click();

    // Bank Account creation step
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    // Finished step
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Verify main app dashboard loads and logout via sidenav
    cy.getBySel("main-feed").should("be.visible");
    cy.getBySel("sidenav-signout").click();
    cy.location("pathname").should("equal", "/signin");
  });

  it("should show validation errors on signin form when fields are empty or invalid", () => {
    cy.visit("/signin");

    cy.getBySel("signin-submit").should("be.disabled");

    cy.getBySel("signin-username").type("testuser");
    cy.getBySel("signin-password").type("123"); // less than min 4 chars
    cy.getBySel("signin-submit").should("be.disabled");

    cy.getBySel("signin-password").type("4");
    cy.getBySel("signin-submit").should("not.be.disabled");
  });

  it("should display an error message on invalid credentials during sign in", () => {
    cy.server();
    cy.route("POST", "/login").as("loginUser");

    cy.visit("/signin");

    cy.getBySel("signin-username").type("nonexistentuser");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser").its("status").should("equal", 401);
    cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password");
  });
});
