import { isMobile } from "../../support/utils";

describe("User Sign-up and Login", function () {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(function () {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page", function () {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should redirect to the home page after login", function () {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword);
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should remember a user", function () {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword, true);
      cy.reload();
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should allow a visitor to sign-up, login, and logout", function () {
    const timestamp = Date.now();
    const newUser = {
      firstName: "Alex",
      lastName: "Morgan",
      username: `alex_morgan_${timestamp}`,
      password: "password123",
    };

    cy.server();
    cy.route("POST", "/users").as("signupUser");
    cy.route("POST", "/login").as("loginUser");

    // 1. Visitor Sign Up
    cy.visit("/signup");
    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);
    cy.getBySel("signup-submit").should("not.be.disabled").click();

    cy.wait("@signupUser");
    cy.location("pathname").should("equal", "/signin");

    // 2. Visitor Sign In
    cy.getBySel("signin-username").type(newUser.username);
    cy.getBySel("signin-password").type(newUser.password);
    cy.getBySel("signin-submit").click();

    cy.wait("@loginUser");

    // 3. Complete User Onboarding
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    // Step 2: Create Bank Account
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Create Bank Account");
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").click();

    // Step 3: Finished
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();
    cy.getBySel("user-onboarding-dialog").should("not.exist");

    // 4. Log Out
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-signout").click();
    cy.location("pathname").should("equal", "/signin");
  });

  it("should display signup errors", function () {
    cy.visit("/signup");

    // First name required
    cy.getBySel("signup-first-name").type("a").clear().blur();
    cy.get("#firstName-helper-text").should("be.visible").and("contain", "First Name is required");

    // Last name required
    cy.getBySel("signup-last-name").type("a").clear().blur();
    cy.get("#lastName-helper-text").should("be.visible").and("contain", "Last Name is required");

    // Username required
    cy.getBySel("signup-username").type("a").clear().blur();
    cy.get("#username-helper-text").should("be.visible").and("contain", "Username is required");

    // Password minimum length validation
    cy.getBySel("signup-password").type("abc").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    // Confirm password mismatch
    cy.getBySel("signup-password").clear().type("password123");
    cy.getBySel("signup-confirmPassword").type("password456").blur();
    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");

    // Submit button remains disabled when form is invalid
    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should display login errors", function () {
    cy.visit("/signin");

    // Username required
    cy.getBySel("signin-username").type("a").clear().blur();
    cy.get("#username-helper-text").should("be.visible").and("contain", "Username is required");

    // Password required
    cy.getBySel("signin-password").type("a").clear().blur();
    cy.get("#password-helper-text").should("be.visible").and("contain", "Enter your password");

    // Password minimum length validation
    cy.getBySel("signin-password").type("abc").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signin-submit").should("be.disabled");

    // Invalid credentials alert
    cy.getBySel("signin-username").type("invalid_user_name");
    cy.getBySel("signin-password").clear().type("invalid_password");
    cy.getBySel("signin-submit").should("not.be.disabled").click();

    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password.");
  });
});
