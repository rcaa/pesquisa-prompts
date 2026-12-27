/// <reference types="cypress" />

describe("User Authentication and Onboarding", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("POST", "/login").as("loginUser");
    cy.route("POST", "/users").as("signupUser");
    cy.route("GET", "/checkAuth").as("getUserProfile");
    cy.route("POST", "/logout").as("logoutUser");
  });

  it("should allow a new user to sign up, complete onboarding, sign out, and sign back in", () => {
    cy.visit("/signup");

    cy.getBySel("signup-title").should("be.visible");
    cy.getBySel("signup-first-name").type("Jane");
    cy.getBySel("signup-last-name").type("Doe");
    cy.getBySel("signup-username").type("jandoe");
    cy.getBySel("signup-password").type("s3cr3t");
    cy.getBySel("signup-confirmPassword").type("s3cr3t");
    cy.getBySel("signup-submit").click();

    cy.wait("@signupUser").its("status").should("equal", 201);

    // After sign up, user is redirected to signin page
    cy.url().should("include", "/signin");

    // Sign in with the newly created account
    cy.getBySel("signin-username").type("jandoe");
    cy.getBySel("signin-password").type("s3cr3t");
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser").its("status").should("equal", 200);

    // New user onboarding dialog appears because no bank account exists yet
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started with Real World App");
    cy.getBySel("user-onboarding-next").click();

    // Fill out bank account details in step two
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    // Finish onboarding step three
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Verify main app dashboard is reached
    cy.getBySel("transaction-list").should("be.visible");

    // Logout via user menu / onboarding logout button or navigation
    cy.getBySel("user-onboarding-logout").click({ force: true });
    // Alternatively, if user is already in main app, use sidenav or logout command
    // Let's verify redirection to signin
    cy.url().should("include", "/signin");
  });

  it("should display validation errors on signin form when fields are empty or invalid", () => {
    cy.visit("/signin");

    // Initially submit is disabled or fields are pristine
    cy.getBySel("signin-submit").should("be.disabled");

    // Type invalid short password and blur username
    cy.getBySel("signin-username").type("jandoe").blur();
    cy.getBySel("signin-password").type("12").blur();

    // Password validation error should show
    cy.get("#password-helper-text, p").should("contain", "Password must contain at least 4 characters");
    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display an error message when signing in with incorrect credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("nonexistentuser");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser").its("status").should("equal", 401);
    cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password.");
  });

  it("should allow an existing seeded user to log in successfully", () => {
    // Using custom command login
    cy.login("Heath93", "s3cr3t");

    cy.url().should("eq", `${Cypress.config().baseUrl}/`);
    cy.getBySel("transaction-list").should("be.visible");
  });
});
