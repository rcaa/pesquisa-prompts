import { isMobile } from "../../support/utils";

describe("User Sign-up and Login", function () {
  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/users").as("signup");
    cy.route("POST", "/login").as("login");
    cy.route("POST", "/logout").as("logout");
  });

  it("should redirect unauthenticated user to signin page", function () {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should redirect to the home page after login", function () {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, "s3cret");
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should remember a user session", function () {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, "s3cret", true);

      cy.getBySel("sidenav-username").should("be.visible");
      cy.getCookie("connect.sid").should("have.property", "expiry");
    });
  });

  it("should allow a visitor to sign-up, login, and logout", function () {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("Edgar");
    cy.getBySel("signup-last-name").type("Johns");
    cy.getBySel("signup-username").type("Edgar.Johns");
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("s3cret");
    cy.getBySel("signup-submit").click();

    cy.wait("@signup");

    cy.login("Edgar.Johns", "s3cret");

    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-logout").click();

    cy.wait("@logout");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should display signup errors", function () {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("a").find("input").clear().blur();
    cy.get("#firstName-helper-text").should("be.visible").and("contain", "First Name is required");

    cy.getBySel("signup-last-name").type("a").find("input").clear().blur();
    cy.get("#lastName-helper-text").should("be.visible").and("contain", "Last Name is required");

    cy.getBySel("signup-username").type("a").find("input").clear().blur();
    cy.get("#username-helper-text").should("be.visible").and("contain", "Username is required");

    cy.getBySel("signup-password").type("a").find("input").clear().blur();
    cy.get("#password-helper-text").should("be.visible").and("contain", "Enter your password");

    cy.getBySel("signup-confirmPassword").type("a").find("input").clear().blur();
    cy.get("#confirmPassword-helper-text").should("be.visible").and("contain", "Confirm your password");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should display error if passwords do not match in signup", function () {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("Edgar");
    cy.getBySel("signup-last-name").type("Johns");
    cy.getBySel("signup-username").type("Edgar.Johns");
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("not-s3cret");

    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");
    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should log out a user", function () {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, "s3cret");

      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
      }

      cy.getBySel("sidenav-signout").click();

      cy.wait("@logout");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});
