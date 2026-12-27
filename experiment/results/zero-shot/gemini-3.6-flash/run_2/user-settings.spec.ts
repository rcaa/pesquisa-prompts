describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByApi("Katharina_Bernier");
    cy.visit("/user/settings");
  });

  it("should render the user settings form with initial user profile details", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("not.have.value", "");
    cy.getBySel("user-settings-lastName-input").should("not.have.value", "");
    cy.getBySel("user-settings-email-input").should("not.have.value", "");
    cy.getBySel("user-settings-phoneNumber-input").should("not.have.value", "");
    cy.getBySel("user-settings-submit").should("not.be.disabled");
  });

  it("should display validation errors when required fields are cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.get("#user-settings-firstName-input-helper-text").should(
      "contain",
      "Enter a first name"
    );

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.get("#user-settings-lastName-input-helper-text").should(
      "contain",
      "Enter a last name"
    );

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.get("#user-settings-email-input-helper-text").should(
      "contain",
      "Enter an email address"
    );

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Enter a phone number"
    );

    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error for an invalid email address format", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalid-email").blur();
    cy.get("#user-settings-email-input-helper-text").should(
      "contain",
      "Must contain a valid email address"
    );
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error for an invalid phone number format", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-123-xyz").blur();
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Phone number is not valid"
    );
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should update user profile details successfully", () => {
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.getBySel("user-settings-firstName-input").clear().type("UpdatedFirst");
    cy.getBySel("user-settings-lastName-input").clear().type("UpdatedLast");
    cy.getBySel("user-settings-email-input").clear().type("updated@example.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("555-123-4567");

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.reload();
    cy.getBySel("user-settings-firstName-input").should("have.value", "UpdatedFirst");
    cy.getBySel("user-settings-lastName-input").should("have.value", "UpdatedLast");
    cy.getBySel("user-settings-email-input").should("have.value", "updated@example.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "555-123-4567");
  });
});
