import { isMobile } from "../../support/utils";

describe("User Sign-up and Login", () => {
  const password = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/users").as("signup");
    cy.route("POST", "/login").as("login");
    cy.route("POST", "/logout").as("logout");
    cy.route("GET", "/checkAuth").as("checkAuth");
  });

  it("should redirect unauthenticated user to signin page", () => {
    cy.visit("/");

    cy.location("pathname").should("equal", "/signin");
    cy.getBySel("signin-username").should("be.visible");
    cy.getBySel("signin-password").should("be.visible");
  });

  it("should redirect to the home page after login", () => {
    cy.database("find", "users", {}).then((user: any) => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(user.username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-submit").click();

      cy.wait("@login");
      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("contain", user.username);
    });
  });

  it("should remember a user for 30 days after login with 'Remember me' checked", () => {
    cy.database("find", "users", {}).then((user: any) => {
      cy.login(user.username, password, true);

      cy.location("pathname").should("equal", "/");
      cy.getCookie("connect.sid").should("exist");
      cy.getCookie("connect.sid").its("expiry").should("be.a", "number");
    });
  });

  it("should display errors for invalid login credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("nonExistentUser");
    cy.getBySel("signin-password").type("invalidPassword");
    cy.getBySel("signin-submit").click();

    cy.wait("@login");
    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should display signin form validation errors", () => {
    cy.visit("/signin");

    // Username is required validation
    cy.getBySel("signin-username").type("test").clear().blur();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    // Password must be at least 4 characters
    cy.getBySel("signin-password").type("123").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    // Password is required validation
    cy.getBySel("signin-password").clear().blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Enter your password");

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display signup form validation errors", () => {
    cy.visit("/signup");

    // First name validation
    cy.getBySel("signup-first-name").type("First").clear().blur();
    cy.get("#firstName-helper-text")
      .should("be.visible")
      .and("contain", "First Name is required");

    // Last name validation
    cy.getBySel("signup-last-name").type("Last").clear().blur();
    cy.get("#lastName-helper-text")
      .should("be.visible")
      .and("contain", "Last Name is required");

    // Username validation
    cy.getBySel("signup-username").type("user").clear().blur();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    // Password min length validation
    cy.getBySel("signup-password").type("123").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    // Password matching validation
    cy.getBySel("signup-password").type("4");
    cy.getBySel("signup-confirmPassword").type("12345").blur();
    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should navigate between signin and signup pages", () => {
    cy.visit("/signin");
    cy.getBySel("signup").click();
    cy.location("pathname").should("equal", "/signup");
    cy.getBySel("signup-title").should("be.visible").and("contain", "Sign Up");

    cy.contains("Have an account? Sign In").click();
    cy.location("pathname").should("equal", "/signin");
    cy.getBySel("signin-username").should("be.visible");
  });

  it("should allow a visitor to sign-up, login, and onboard", () => {
    const timestamp = Date.now();
    const newUser = {
      firstName: "Test",
      lastName: "User",
      username: `testuser_${timestamp}`,
      password: "password123",
    };

    cy.visit("/signup");
    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);
    cy.getBySel("signup-submit").click();

    cy.wait("@signup");
    cy.location("pathname").should("equal", "/signin");

    // Sign in with the newly created account
    cy.login(newUser.username, newUser.password);

    // Verify Onboarding Dialog Step 1
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    // Verify Onboarding Dialog Step 2 (Bank Account Setup)
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Create Bank Account"
    );
    cy.getBySel("bankaccount-bankName-input").type("Acceptance Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").click();

    // Verify Onboarding Dialog Step 3 (Finished)
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Ensure dialog is dismissed and home feed is loaded
    cy.getBySel("user-onboarding-dialog").should("not.exist");
    cy.location("pathname").should("equal", "/");
  });

  it("should log out an authenticated user", () => {
    cy.database("find", "users", {}).then((user: any) => {
      cy.login(user.username, password);

      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
      }

      cy.getBySel("sidenav-signout").click();

      cy.wait("@logout");
      cy.location("pathname").should("equal", "/signin");

      // Verify session was terminated by checking protected route redirection
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});
