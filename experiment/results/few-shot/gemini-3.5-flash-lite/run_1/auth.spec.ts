/// <reference types="cypress" />

describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should allow a user to sign up, complete onboarding, and sign out", () => {
    cy.server();
    cy.route("POST", "/users").as("signupUser");
    cy.route("POST", "/login").as("loginUser");
    cy.route("POST", "/logout").as("logoutUser");
    cy.route("POST", "/bankAccounts").as("createBankAccount");

    cy.visit("/signup");

    cy.getBySel("signup-title").should("be.visible");
    cy.getBySel("signup-first-name").type("Jane");
    cy.getBySel("signup-last-name").type("Doe");
    cy.getBySel("signup-username").type("janedoe");
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("s3cret");
    cy.getBySel("signup-submit").click();

    cy.wait("@signupUser").its("status").should("equal", 201);
    cy.wait("@loginUser").its("status").should("equal", 200);

    // User Onboarding Dialog should appear for new users without bank accounts
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    // Step 2: Create Bank Account
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);

    // Step 3: Finished
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Verify main app dashboard loads after onboarding
    cy.getBySel("main").should("be.visible");

    // Sign out
    cy.getBySel("sidenav-signout").click();
    cy.wait("@logoutUser");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should allow an existing user to sign in and view the dashboard", () => {
    cy.server();
    cy.route("POST", "/login").as("loginUser");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.visit("/signin");

    cy.getBySel("signin-username").type("sara_jones");
    cy.getBySel("signin-password").type("s3cret");
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser").its("status").should("equal", 200);
    cy.wait("@getUserProfile").its("status").should("equal", 200);

    cy.location("pathname").should("equal", "/");
    cy.getBySel("main").should("be.visible");
    cy.getBySel("sidenav-username").should("contain", "Sara Jones");
  });

  it("should display error feedback for invalid sign-in credentials", () => {
    cy.server();
    cy.route("POST", "/login").as("loginUser");

    cy.visit("/signin");

    cy.getBySel("signin-username").type("nonexistent");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser").its("status").should("equal", 401);
    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password");
  });

  it("should validate sign-in form fields and disable submission when empty or invalid", () => {
    cy.visit("/signin");

    cy.getBySel("signin-submit").should("be.disabled");

    cy.getBySel("signin-username").type("a").clear().blur();
    cy.getBySel("signin-password").type("12").clear().blur();

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should validate sign-up form fields and display validation errors", () => {
    cy.visit("/signup");

    cy.getBySel("signup-submit").should("be.disabled");

    cy.getBySel("signup-first-name").type("John").clear().blur();
    cy.getBySel("signup-last-name").type("Doe").clear().blur();
    cy.getBySel("signup-username").type("johndoe").clear().blur();
    cy.getBySel("signup-password").type("123").clear().blur();
    cy.getBySel("signup-confirmPassword").type("1234").clear().blur();

    cy.getBySel("signup-submit").should("be.disabled");
  });
});
